import Link from "next/link";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { owner, session, configured, localStudio } from "@/lib/db";
import { backendUnavailable } from "@/lib/supabase-config";
import { configuredPassword, localSignIn, prepareLocalOwner, sessionCookie, sessionDuration } from "@/lib/local-studio";

async function allowLocalLogin(){
  if(process.env.NODE_ENV==="production")return true;
  const host=(await headers()).get("host")||"";
  return /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
}

async function signIn(form:FormData){
  "use server";
  const password=String(form.get("password")||"");
  if(localStudio){
    if(!await allowLocalLogin())redirect("/admin/login?error=setup");
    const token=localSignIn(password);
    if(!token)redirect("/admin/login?error=credentials");
    const jar=await cookies();
    jar.set(sessionCookie,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/admin",maxAge:sessionDuration});
    redirect("/admin");
  }
  const db=await session();
  if(!db)redirect("/admin/login?error=setup");
  const email=String(form.get("email")||"").trim();
  if(email.length>254||password.length>256)redirect("/admin/login?error=credentials");
  let outcome = "credentials";
  try {
    const {data,error}=await db.auth.signInWithPassword({email,password});
    if (error) outcome = backendUnavailable(error) ? "unavailable" : error.status === 429 ? "limited" : "credentials";
    else {
      const {data:allowed,error:lookupError}=await db.rpc("is_owner");
      if(!lookupError && data.user?.email_confirmed_at && allowed===true) outcome = "success";
      else {
        outcome = lookupError ? "unavailable" : "credentials";
        await db.auth.signOut({scope:"local"});
      }
    }
  } catch { outcome = "unavailable"; }
  if (outcome === "success") redirect("/admin");
  redirect(`/admin/login?error=${outcome}`);
}
export default async function Login({searchParams}:{searchParams:Promise<{error?:string}>}){
  if(await owner())redirect("/admin");
  const {error}=await searchParams;
  const allowLocal=localStudio&&await allowLocalLogin();
  if(allowLocal)prepareLocalOwner();
  return <div className="login">
    <Link className="text-link" href="/">← Back to portfolio</Link>
    <p className="eyebrow"><span/> OWNER ACCESS</p><h1>Portfolio Studio</h1>
    {allowLocal&&!configuredPassword&&<p>Use the password in <code>owner-password.txt</code> in your local Studio data folder.</p>}
    {!configured&&!allowLocal?<p>{localStudio?"Open Studio on localhost to sign in.":"Connect Supabase and provision the owner account to enable Studio. See the setup guide in the README."}</p>:
      <form action={signIn} className="form-stack">
        {configured&&<label>Email<input name="email" type="email" autoComplete="username" required/></label>}
        <label>Password<input name="password" type="password" autoComplete="current-password" maxLength={256} required/></label>
        <button className="button primary">Sign in</button>
        {configured&&<Link className="text-link" href="/admin/reset-password">Forgot password?</Link>}
        {error&&<p role="alert">{error === "unavailable" ? "The Studio database or authentication service is temporarily unavailable. Your password has not been rejected. Check the Supabase project status and try again." : error === "limited" ? "Too many attempts. Wait before trying again." : error === "setup" ? "Studio is not configured on this deployment." : "Sign-in failed. Check your verified owner credentials."}</p>}
      </form>}
  </div>;
}
