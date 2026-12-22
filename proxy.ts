import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { boundedFetch, supabaseConfig } from "@/lib/supabase-config";

export async function proxy(request:NextRequest){
  const config=supabaseConfig(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  let response=NextResponse.next({request});
  response.headers.set("Cache-Control","private, no-store");
  if(!config)return response;
  const db=createServerClient(config.url,config.key,{global:{fetch:boundedFetch},cookies:{
    getAll:()=>request.cookies.getAll(),
    setAll(values){
      values.forEach(({name,value})=>request.cookies.set(name,value));
      response=NextResponse.next({request});
      values.forEach(({name,value,options})=>response.cookies.set(name,value,options));
    }
  }});
  // The private page checks ownership separately. A network outage must not crash the login route.
  try { await db.auth.getUser(); } catch { /* Fail closed in the route authorization check. */ }
  response.headers.set("Cache-Control","private, no-store");
  return response;
}
export const config={matcher:["/admin/:path*"]};
