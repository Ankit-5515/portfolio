import { cookies } from "next/headers";
import { connection } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { publicFallback, readPublication } from "./read-publication";
import { localPublished, localSession, sessionCookie } from "./local-studio";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const configured = Boolean(url && key);
export const localStudio = !url && !key && (process.env.NODE_ENV === "development" || process.env.DIMENSION_LOCAL_STUDIO === "1");
export async function session() {
  if (!url || !key) return null;
  const jar = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) { try { values.forEach(({ name, value, options }) => jar.set(name, value, options)); }
        catch (error) { if (!(error instanceof Error) || !error.message.includes("Cookies can only be modified")) throw error; } }
    }
  });
}
export async function owner() {
  if(localStudio){
    const jar=await cookies();
    return localSession(jar.get(sessionCookie)?.value)?{kind:"local" as const}:null;
  }
  const db = await session();
  if (!db) return null;
  const { data } = await db.auth.getUser();
  if (!data.user?.email_confirmed_at) return null;
  const { data: allowed } = await db.rpc("is_owner");
  return allowed === true ? {kind:"supabase" as const,client:db} : null;
}
export const published = cache(async () => {
  await connection();
  if(localStudio){
    return localPublished()??publicFallback;
  }
  if (!url || !key) return publicFallback;
  return readPublication(() => {
    const db = createClient(url, key, {
      auth: { persistSession: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) }
    });
    return db.from("publication").select("body").eq("id", 1)
      .abortSignal(AbortSignal.timeout(4000)).retry(false).maybeSingle();
  });
});
export function service() {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && secret ? createClient(url,secret,{ auth:{ persistSession:false } }) : null;
}
