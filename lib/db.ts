import { cookies } from "next/headers";
import { connection } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { publicFallback, readPublication } from "./read-publication";
import { localPublished, localSession, sessionCookie } from "./local-studio";

import { boundedFetch, supabaseConfig } from "./supabase-config";

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const rawKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const config = supabaseConfig(rawUrl, rawKey);
export const configured = Boolean(config);
export const localStudio = process.env.VERCEL !== "1" && !rawUrl && !rawKey && (process.env.NODE_ENV === "development" || process.env.DIMENSION_LOCAL_STUDIO === "1");
export async function session() {
  if (!config) return null;
  const jar = await cookies();
  return createServerClient(config.url, config.key, {
    global: { fetch: boundedFetch },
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
  try {
    const { data, error } = await db.auth.getUser();
    if (error || !data.user?.email_confirmed_at) return null;
    const { data: allowed, error: lookupError } = await db.rpc("is_owner");
    return !lookupError && allowed === true ? {kind:"supabase" as const,client:db} : null;
  } catch { return null; }
}
export const published = cache(async () => {
  await connection();
  if(localStudio){
    return localPublished()??publicFallback;
  }
  if (!config) return publicFallback;
  return readPublication(() => {
    const db = createClient(config.url, config.key, {
      auth: { persistSession: false },
      global: { fetch: boundedFetch }
    });
    return db.from("publication").select("body").eq("id", 1)
      .abortSignal(AbortSignal.timeout(4000)).retry(false).maybeSingle();
  });
});
export function service() {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return config && secret?.trim() ? createClient(config.url,secret.trim(),{ auth:{ persistSession:false }, global: { fetch: boundedFetch } }) : null;
}
