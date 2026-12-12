import type { SupabaseClient } from "@supabase/supabase-js";

type Invite = { token_hash: string } | { access_token: string; refresh_token: string };
export type PasswordFlow = "invite" | "recovery";

function single(params: URLSearchParams, name: string) {
  const values = params.getAll(name);
  return values.length === 1 && /^\S+$/.test(values[0]) ? values[0] : null;
}

function ambiguous(params: URLSearchParams) {
  const keys = [...params.keys()];
  return new Set(keys).size !== keys.length ||
    ["error", "error_code", "error_description", "code"].some(name => params.has(name));
}

export function invitationLink(value: string, project: string, flow: PasswordFlow = "invite"): Invite | null {
  try {
    const link = new URL(value.trim());
    if (link.protocol !== "https:" || link.origin !== new URL(project).origin ||
        link.username || link.password || link.pathname !== "/auth/v1/verify" || link.hash) return null;
    const params = link.searchParams;
    if (ambiguous(params) || single(params, "type") !== flow || params.has("token") === params.has("token_hash") ||
        params.has("access_token") || params.has("refresh_token")) return null;
    // Native invite URLs call the hashed token "token". Never follow redirect_to.
    const hash = single(params, params.has("token") ? "token" : "token_hash");
    return hash ? { token_hash: hash } : null;
  } catch {
    return null;
  }
}

export function invitationFragment(value: string, flow: PasswordFlow = "invite"): Invite | null {
  if (!value.startsWith("#")) return null;
  const params = new URLSearchParams(value.slice(1));
  if (ambiguous(params) || single(params, "type") !== flow ||
      params.has("token") || params.has("token_hash")) return null;
  const access_token = single(params, "access_token");
  const refresh_token = single(params, "refresh_token");
  return access_token && refresh_token ? { access_token, refresh_token } : null;
}

function parseLink(value: string) {
  if (!/^https?:\/\//i.test(value) || /[\s\\]/.test(value)) return null;
  const url = new URL(value);
  return url.username || url.password ? null : url;
}

// Parse a single mail-provider wrapper locally. Never visit the wrapper or its target.
function unwrap(url: URL) {
  const microsoft = /^(?:[a-z0-9-]+\.)?safelinks\.protection\.outlook\.com$/.test(url.host)
    && url.pathname === "/";
  const google = ["www.google.com", "google.com", "mail.google.com"].includes(url.host)
    && url.pathname === "/url";
  if (!microsoft && !google) return url;
  const params = url.searchParams;
  if (url.protocol !== "https:" || url.hash || ambiguous(params) ||
      ["token", "token_hash", "type", "access_token", "refresh_token"].some(name => params.has(name))) return null;
  if (params.has("q") && (!google || params.has("url"))) return null;
  const inner = single(params, params.has("q") ? "q" : "url");
  return inner ? parseLink(inner) : null;
}

export function passwordLink(value: string, project: string, flow: PasswordFlow, siteOrigin: string): Invite | null {
  try {
    const outer = parseLink(value.trim());
    const link = outer && unwrap(outer);
    if (!link) return null;
    if (!link.hash) return invitationLink(link.href, project, flow);
    const path = flow === "recovery" ? "/admin/reset-password" : "/admin/activate";
    const local = link.origin === "http://localhost:3000" || link.origin === "http://127.0.0.1:3000";
    const site = link.protocol === "https:" && link.origin === siteOrigin;
    if ((!local && !site) || link.search || (link.pathname !== "/" && link.pathname !== path)) return null;
    return invitationFragment(link.hash, flow);
  } catch {
    return null;
  }
}

export async function verifyOwner(client: SupabaseClient, id: string, flow: PasswordFlow = "invite") {
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user || user.id !== id || !user.email_confirmed_at || user.is_anonymous) return false;
  if (flow === "invite" && !user.invited_at) return false;
  const owner = await client.rpc("is_owner");
  return !owner.error && owner.data === true;
}

export async function redeemInvitation(client: SupabaseClient, invite: Invite, flow: PasswordFlow = "invite") {
  let id: string | undefined;
  if ("token_hash" in invite) {
    const { data, error } = await client.auth.verifyOtp({ type: flow, token_hash: invite.token_hash });
    if (error || !data.session) return null;
    id = data.session.user.id;
  } else {
    // Verify both halves of the redirect belong to the very same Supabase session.
    const original = await client.auth.getClaims(invite.access_token);
    const claims = original.data?.claims;
    if (!claims?.session_id || !claims.sub) return null;
    const { data, error } = await client.auth.refreshSession({ refresh_token: invite.refresh_token });
    if (error || !data.session || data.session.user.id !== claims.sub) return null;
    const refreshed = await client.auth.getClaims(data.session.access_token);
    if (refreshed.data?.claims.session_id !== claims.session_id) return null;
    id = claims.sub;
  }
  return id && await verifyOwner(client, id, flow) ? id : null;
}
