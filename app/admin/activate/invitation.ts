import type { SupabaseClient } from "@supabase/supabase-js";

type Invite = { token_hash: string } | { access_token: string; refresh_token: string };
export type PasswordFlow = "invite" | "recovery";

function single(params: URLSearchParams, name: string) {
  const values = params.getAll(name);
  return values.length === 1 && /^\S+$/.test(values[0]) ? values[0] : null;
}

export function invitationLink(value: string, project: string, flow: PasswordFlow = "invite"): Invite | null {
  try {
    const link = new URL(value.trim());
    if (link.protocol !== "https:" || link.origin !== new URL(project).origin ||
        link.username || link.password || link.pathname !== "/auth/v1/verify" || link.hash) return null;
    const params = link.searchParams;
    if (single(params, "type") !== flow || params.has("token") === params.has("token_hash") ||
        params.has("access_token") || params.has("refresh_token") || params.has("code")) return null;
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
  if (single(params, "type") !== flow || params.has("error") || params.has("code") ||
      params.has("token") || params.has("token_hash")) return null;
  const access_token = single(params, "access_token");
  const refresh_token = single(params, "refresh_token");
  return access_token && refresh_token ? { access_token, refresh_token } : null;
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
