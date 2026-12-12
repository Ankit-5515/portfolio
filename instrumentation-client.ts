// Supabase can return to the site root when a specific callback isn't allowed.
// Keep credentials in the fragment, on this origin, and out of server requests.
if (process.env.NEXT_PUBLIC_SUPABASE_URL && location.hash &&
    (location.pathname === "/" || location.pathname === "/admin/login")) {
  const params = new URLSearchParams(location.hash.slice(1));
  const flow = params.get("type");
  const hasSession = params.has("access_token") && params.has("refresh_token");
  if ((flow === "recovery" || flow === "invite") && hasSession) {
    const path = flow === "invite" ? "/admin/activate" : "/admin/reset-password";
    location.replace(path + location.hash);
  } else if (params.get("error_code") === "otp_expired") {
    location.replace("/admin/reset-password#error=expired");
  }
}
