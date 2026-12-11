// Run explicitly on Vercel only. Normal builds and HTTP requests never run SQL setup.
import { readFile } from "node:fs/promises";
import { createHash, X509Certificate } from "node:crypto";
import postgres from "postgres";

const env = process.env;
const apply = process.argv.includes("--apply");
const enroll = process.argv.includes("--enroll-owner");
const checkOwner = process.argv.includes("--check-owner");
const invite = process.argv.includes("--invite-owner");
const sendPasswordLink = process.argv.includes("--send-password-link");
let step = "checking the production project";
let db;

try {
  if ([apply, enroll, checkOwner, invite, sendPasswordLink].filter(Boolean).length > 1 ||
      ((enroll || checkOwner || sendPasswordLink) && !/^[a-f0-9]{64}$/.test(env.OWNER_EMAIL_SHA256 ?? ""))) {
    throw new Error("Owner operations require a separate invocation and one account");
  }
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

  step = "verifying the Supabase database certificate";
  const cert = await fetch("https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt",
    { signal: AbortSignal.timeout(10000), redirect: "error" });
  const ca = await cert.text();
  if (!cert.ok || new X509Certificate(ca).fingerprint256 !==
      "80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA") {
    throw new Error("Unexpected database certificate");
  }

  step = "connecting with verified TLS";
  database.search = "";
  db = postgres(database.href, {
    ssl: { ca, rejectUnauthorized: true }, prepare: false, max: 1, connect_timeout: 10,
    onnotice: () => {}
  });
  const migration = await readFile(new URL("../../supabase/migrations/001_dimension.sql", import.meta.url), "utf8");
  const enrolled = await db.begin(async sql => {
    if (sendPasswordLink) {
      step = "checking the password email request";
      const email = env.STUDIO_INVITE_EMAIL?.trim().toLowerCase();
      const host = env.VERCEL_PROJECT_PRODUCTION_URL;
      const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      const requested = Number(env.REQUESTED_AT);
      if (!email || createHash("sha256").update(email).digest("hex") !== env.OWNER_EMAIL_SHA256 ||
          !key || !host || !/^[a-z0-9.-]+$/i.test(host) || !/^\d{13}$/.test(env.REQUESTED_AT ?? "")) {
        throw new Error("Invalid password request configuration");
      }

      // Serialize retries without locking the Auth row that Supabase needs to update.
      await sql`set transaction isolation level read committed, read only`;
      await sql`set local lock_timeout = '5s'`;
      await sql`select pg_advisory_xact_lock(91502)`;
      const readOwner = async () => {
        const rows = await sql`
          select u.id, extract(epoch from u.recovery_sent_at) * 1000 as sent,
            o.user_id is not null and u.email_confirmed_at is not null and u.deleted_at is null
              and not u.is_anonymous and not u.is_sso_user
              and (u.banned_until is null or u.banned_until < now()) as eligible
          from auth.users u left join public.owners o on o.user_id = u.id
          where encode(sha256(convert_to(lower(trim(u.email)), 'UTF8')), 'hex') = ${env.OWNER_EMAIL_SHA256}`;
        if (rows.length !== 1 || !rows[0].eligible) throw new Error("No unique verified owner");
        return rows[0];
      };
      const before = await readOwner();
      const age = Date.now() - requested;
      if (age < 0 || age > 900_000) throw new Error("Invalid request time");
      if (Number(before.sent) >= requested) {
        console.log("Studio password email skipped. This request was already processed.");
        return;
      }
      step = "requesting a password email";
      const { createClient } = await import("@supabase/supabase-js");
      const client = createClient(api.origin, key, {
        auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(15000) }) }
      });
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: "https://" + host + "/admin/reset-password"
      });
      if (error) {
        const reason = /^[a-z_]{3,60}$/.test(error.code) ? error.code : "rejected";
        console.error("Studio password email rejected:", error.status, reason);
        throw new Error("Password request rejected");
      }
      step = "verifying the password email timestamp";
      const after = await readOwner();
      if (after.id !== before.id || !(Number(after.sent) >= requested && Number(after.sent) > Number(before.sent))) {
        throw new Error("Unconfirmed request");
      }
      console.log("Studio password email accepted by Supabase. Recovery timestamp advanced.");
      return;
    }
    if (checkOwner) {
      step = "checking the selected account";
      await sql`set transaction read only`;
      const [result] = await sql`
        select case
          when count(*) = 0 then 'absent'
          when count(*) > 1 then 'ambiguous'
          when bool_or(deleted_at is not null or is_anonymous or is_sso_user or banned_until >= now()) then 'inactive or SSO'
          when bool_or(email_confirmed_at is null) then 'unverified'
          when bool_or(o.user_id is not null) then 'verified owner'
          else 'verified without owner access'
        end as status
        from auth.users u left join public.owners o on o.user_id = u.id
        where encode(sha256(convert_to(lower(trim(u.email)), 'UTF8')), 'hex') = ${env.OWNER_EMAIL_SHA256}`;
      console.log("Studio account status:", result.status);
      return;
    }
    step = "checking for existing Studio objects";
    await sql`set local lock_timeout = '5s'`;
    await sql`select pg_advisory_xact_lock(91501)`;
    if (invite) {
      step = "checking that the invitation is for a new owner";
      const email = env.STUDIO_INVITE_EMAIL?.trim().toLowerCase();
      const host = env.VERCEL_PROJECT_PRODUCTION_URL;
      const secret = env.SUPABASE_SERVICE_ROLE_KEY;
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !secret || !host || !/^[a-z0-9.-]+$/i.test(host)) {
        throw new Error("Missing invitation configuration");
      }
      await sql`lock table public.owners in share row exclusive mode`;
      const [state] = await sql`
        select exists(select 1 from public.owners) as occupied,
               exists(select 1 from auth.users where lower(trim(email)) = ${email}) as known`;
      if (state.occupied || state.known) {
        console.log("Studio invitation skipped. An owner or account already exists.");
        return;
      }
      step = "requesting a Supabase verification email";
      const { createClient } = await import("@supabase/supabase-js");
      const client = createClient(api.origin, secret, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15000) }) }
      });
      const { data, error } = await client.auth.admin.inviteUserByEmail(email, {
        redirectTo: "https://" + host + "/admin/activate"
      });
      if (error) {
        const reason = /^[a-z_]{3,60}$/.test(error.code) ? error.code : "rejected";
        console.error("Studio invitation rejected:", error.status, reason);
        throw new Error("Invitation failed");
      }
      step = "reserving access for the new invited account";
      // A pending invitation cannot sign in. Only the exact Auth UUID issued
      // for this invitation receives access once the mailbox is verified.
      const [reserved] = await sql`
        insert into public.owners(user_id)
        select id from auth.users where id = ${data.user.id} and lower(email) = ${email}
          and invited_at is not null and deleted_at is null and not is_anonymous and not is_sso_user
          and (banned_until is null or banned_until < now())
        returning user_id`;
      if (reserved?.user_id !== data.user.id) throw new Error("Invitation identity mismatch");
      return true;
    }
    if (enroll) {
      step = "matching the verified owner";
      await sql`lock table public.owners in share row exclusive mode`;
      const accounts = await sql`
        select id, email_confirmed_at is not null as verified
        from auth.users
        where encode(sha256(convert_to(lower(trim(email)), 'UTF8')), 'hex') = ${env.OWNER_EMAIL_SHA256}
          and deleted_at is null and not is_anonymous and not is_sso_user
          and (banned_until is null or banned_until < now())
        for share`;
      if (accounts.length !== 1 || !accounts[0].verified) {
        console.log("Studio enrollment skipped. Account status:",
          accounts.length === 0 ? "missing or inactive" : "unverified or ambiguous");
        return;
      }
      const [current] = await sql`select exists(select 1 from public.owners) as occupied`;
      if (current.occupied) throw new Error("Owner already assigned");
      const [owner] = await sql`insert into public.owners(user_id) values (${accounts[0].id}) returning user_id`;
      if (owner?.user_id !== accounts[0].id) throw new Error("Owner enrollment failed");
      return true;
    }
    const [state] = await sql`
      select
        (select count(*)::int from pg_class where relnamespace = 'public'::regnamespace
          and relname in ('owners','draft','revisions','publication','messages','messages_rate')) as tables,
        (select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace
          and proname in ('is_owner','save_dimension','submit_dimension')) as functions,
        (select count(*)::int from storage.buckets where id='portfolio-media' or name='portfolio-media') as buckets,
        (select count(*)::int from pg_policies where schemaname='storage' and tablename='objects'
          and starts_with(policyname, 'portfolio_media_')) as policies,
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
  if (invite && enrolled) console.log("Studio invitation accepted by Supabase. Awaiting email verification.");
  if (enroll) console.log("Studio owner verified and enrolled:", enrolled === true);
} catch (error) {
  // Avoid printing connection strings, SQL text, or data from the production database.
  const code = /^[A-Z0-9_]{3,48}$/.test(error.code) ? error.code : "CHECK_FAILED";
  console.error("Studio setup stopped while " + step + " (" + code + ").");
  process.exitCode = 1;
} finally {
  if (db) await db.end({ timeout: 2 });
}
