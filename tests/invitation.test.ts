import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { invitationFragment, invitationLink, redeemInvitation } from "../app/admin/activate/invitation";

const project = "https://studio.example.invalid";
const link = project + "/auth/v1/verify?type=invite&token=hashed";
const fragment = "#type=invite&access_token=access&refresh_token=refresh";

function fakeClient(owner = true, confirmed = true, refreshedSession = "session") {
  const user = { id: "owner", invited_at: "earlier", email_confirmed_at: confirmed ? "now" : null };
  const session = { user, access_token: "new-token" };
  const auth = {
    verifyOtp: vi.fn(async () => ({ data: { session } })),
    getClaims: vi.fn(async (token: string) => ({ data: { claims: {
      sub: user.id, session_id: token === "access" ? "session" : refreshedSession
    } } })),
    refreshSession: vi.fn(async () => ({ data: { session } })),
    getUser: vi.fn(async () => ({ data: { user } }))
  };
  return { auth, rpc: vi.fn(async () => ({ data: owner })) } as unknown as SupabaseClient;
}

describe("owner activation", () => {
  it("redeems the hash from an original link without following its redirect", async () => {
    const invite = invitationLink(link + "&redirect_to=https%3A%2F%2Fother.example.invalid", project);
    expect(invite).toEqual({ token_hash: "hashed" });
    const client = fakeClient();
    await expect(redeemInvitation(client, invite!)).resolves.toBe("owner");
    expect(client.auth.verifyOtp).toHaveBeenCalledWith({ type: "invite", token_hash: "hashed" });
    expect(client.rpc).toHaveBeenCalledWith("is_owner");
  });

  it.each([
    "invalid", link.replace("https:", "http:"), link.replace("studio.", "other."),
    link.replace("studio.", "user@studio."), link.replace("verify", "logout"),
    link.replace("invite", "recovery"), link + "&type=invite", link + "&token_hash=second",
    link + "&token=second", link + "#access_token=extra"
  ])("rejects other origins, paths and mixed credentials in %s", value => {
    expect(invitationLink(value, project)).toBeNull();
  });

  it("requires a complete invite fragment without duplicates or other auth flows", () => {
    expect(invitationFragment(fragment)).toEqual({ access_token: "access", refresh_token: "refresh" });
    for (const value of [fragment.replace("invite", "recovery"), fragment + "&refresh_token=x",
      fragment + "&error=expired", fragment + "&token=extra", "#type=invite&access_token=only"]) {
      expect(invitationFragment(value)).toBeNull();
    }
  });

  it("requires the same session and a confirmed, authorized owner", async () => {
    const invite = invitationFragment(fragment)!;
    await expect(redeemInvitation(fakeClient(), invite)).resolves.toBe("owner");
    await expect(redeemInvitation(fakeClient(false), invite)).resolves.toBeNull();
    await expect(redeemInvitation(fakeClient(true, false), invite)).resolves.toBeNull();
    await expect(redeemInvitation(fakeClient(true, true, "unrelated"), invite)).resolves.toBeNull();
  });
});
