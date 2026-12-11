// Run explicitly on Vercel only. Normal builds and HTTP requests never run SQL setup.
import { readFile } from "node:fs/promises";
import postgres from "postgres";

const env = process.env;
const apply = process.argv.includes("--apply");
let step = "checking the production project";
let db;

try {
  const project = env.SUPABASE_PROJECT_REF;
  const api = new URL(env.NEXT_PUBLIC_SUPABASE_URL);
  const database = new URL(env.POSTGRES_URL);
  const pooled = database.hostname.endsWith(".pooler.supabase.com") &&
    decodeURIComponent(database.username) === "postgres." + project;
  const direct = database.hostname === "db." + project + ".supabase.co";
  if (env.VERCEL_ENV !== "production" || !project || api.origin !== "https://" + project + ".supabase.co" ||
      !["postgres:", "postgresql:"].includes(database.protocol) || !(pooled || direct)) {
    throw new Error("Unverified target");
  }

  step = "connecting with verified TLS";
  database.search = "";
  db = postgres(database.href, {
    ssl: { rejectUnauthorized: true }, prepare: false, max: 1, connect_timeout: 10,
    onnotice: () => {}
  });
  const migration = await readFile(new URL("../../supabase/migrations/001_dimension.sql", import.meta.url), "utf8");
  await db.begin(async sql => {
    step = "checking for existing Studio objects";
    await sql`set local lock_timeout = '5s'`;
    await sql`select pg_advisory_xact_lock(91501)`;
    const [state] = await sql`
      select
        (select count(*)::int from pg_class where relnamespace = 'public'::regnamespace
          and relname in ('owners','draft','revisions','publication','messages','messages_rate')) as tables,
        (select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace
          and proname in ('is_owner','save_dimension','submit_dimension')) as functions,
        (select count(*)::int from storage.buckets where id='portfolio-media' or name='portfolio-media') as buckets,
        (select count(*)::int from pg_policies where schemaname='storage' and tablename='objects'
          and policyname like 'portfolio_media_%') as policies,
        to_regnamespace('portfolio_private') is not null as private_schema`;
    console.log("Studio preflight", JSON.stringify(state));
    if (!apply) return;
    if (Object.values(state).some(Boolean)) throw new Error("Existing setup requires review");

    step = "creating Studio objects";
    // Only the fixed, version-controlled migration is executed, in one transaction.
    await sql.unsafe(migration).simple();
    step = "checking access before committing";
    const [access] = await sql`
      select
        (select count(*) from pg_class where relnamespace='public'::regnamespace
          and relname in ('owners','draft','revisions','publication','messages') and relrowsecurity) = 5
        and has_table_privilege('anon','public.publication','SELECT')
        and not has_table_privilege('anon','public.publication','INSERT,UPDATE,DELETE')
        and not has_table_privilege('anon','public.draft','SELECT')
        and not has_table_privilege('anon','public.messages','SELECT')
        and not has_function_privilege('authenticated','public.submit_dimension(jsonb,text)','EXECUTE')
        and has_function_privilege('service_role','public.submit_dimension(jsonb,text)','EXECUTE')
        and has_function_privilege('authenticated','public.save_dimension(timestamptz,jsonb,jsonb)','EXECUTE')
        and not has_function_privilege('anon','public.save_dimension(timestamptz,jsonb,jsonb)','EXECUTE')
        and exists (select 1 from storage.buckets where id='portfolio-media' and public) as valid`;
    if (!access.valid) throw new Error("Unexpected privileges");
    await sql`notify pgrst, 'reload schema'`;
  });
  if (apply) console.log("Studio setup committed. Row security and API privileges verified.");
} catch (error) {
  // Avoid printing connection strings, SQL text, or data from the production database.
  const code = /^[A-Z0-9_]{3,48}$/.test(error.code) ? error.code : "CHECK_FAILED";
  console.error("Studio setup stopped while " + step + " (" + code + ").");
  process.exitCode = 1;
} finally {
  if (db) await db.end({ timeout: 2 });
}
