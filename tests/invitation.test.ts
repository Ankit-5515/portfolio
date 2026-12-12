import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { invitationFragment, invitationLink, passwordLink, redeemInvitation } from "../app/admin/activate/invitation";

const project = "https://studio.example.invalid";
const link = project + "/auth/v1/verify?type=invite&token=hashed";
const fragment = "#type=invite&access_token=access&refresh_token=refresh";
const site = "https://portfolio.example.invalid";
const resetLink = link.replace("invite", "recovery");
const resetFragment = fragment.replace("invite", "recovery");
const callback = site + "/admin/reset-password" + resetFragment;
const safe = "https://nam01.safelinks.protection.outlook.com/?url=";
const google = "https://www.google.com/url?q=";

describe("copied Studio links", () => {
  const parse = (value: string) => passwordLink(value, project, "recovery", site);

  it.each([resetLink, safe + encodeURIComponent(resetLink) + "&data=tracking",
    google + encodeURIComponent(resetLink) + "&source=gmail",
    "https://www.google.com/url?sa=D&url=" + encodeURIComponent(resetLink)])(
    "parses one trusted verification link inside %s", value => {
      expect(parse(value)).toEqual({ token_hash: "hashed" });
    });

  it.each([callback, site + "/" + resetFragment, "http://localhost:3000/" + resetFragment,
    "http://127.0.0.1:3000/admin/reset-password" + resetFragment, safe + encodeURIComponent(callback)])(
    "validates a copied recovery redirect on %s", value => {
      expect(parse(value)).toEqual({ access_token: "access", refresh_token: "refresh" });
    });

  it("separates invitation and recovery callbacks", () => {
    const url = site + "/admin/activate" + fragment;
    expect(passwordLink(url, project, "invite", site)).toEqual({ access_token: "access", refresh_token: "refresh" });
    expect(parse(url)).toBeNull();
    expect(parse(site + "/admin/activate" + resetFragment)).toBeNull();
    expect(passwordLink(callback, project, "invite", site)).toBeNull();
  });

  it.each([
    callback.replace("https:", "http:"), callback.replace("portfolio.", "user@portfolio."),
    callback.replace(".invalid", ".invalid.evil"), "http://localhost:3001/" + resetFragment,
    "http://localhost:3000/other" + resetFragment, callback.replace("#", "?token=extra#"),
    callback + "&error_code=otp_expired", callback + "&access_token=again", callback + "&code=extra",
    resetLink + "&redirect_to=a&redirect_to=b", resetLink + "&error=expired",
    safe + encodeURIComponent(link), safe + encodeURIComponent("javascript:alert(1)"),
    safe + encodeURIComponent(google + encodeURIComponent(resetLink)), safe + encodeURIComponent(resetLink) + "&url=b",
    safe.replace("outlook.com", "outlook.com.evil") + encodeURIComponent(resetLink),
    safe.replace("https:", "http:") + encodeURIComponent(resetLink),
    google + encodeURIComponent(resetLink) + "&url=b", google + encodeURIComponent(resetLink) + "&token=extra",
    google + encodeURIComponent(callback.replace("portfolio.", "other.")),
    google + encodeURIComponent(resetLink) + fragment,
  ])("rejects unsafe or ambiguous copied URL %s", value => {
    expect(parse(value)).toBeNull();
  });
});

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
  it("accepts a reset link only on the recovery page and verifies it as recovery", async () => {
    const reset = link.replace("invite", "recovery");
    expect(invitationLink(reset, project)).toBeNull();
    expect(invitationLink(link, project, "recovery")).toBeNull();
    expect(invitationLink(reset.replace("studio.", "other."), project, "recovery")).toBeNull();
    expect(invitationLink(reset + "&type=invite", project, "recovery")).toBeNull();
    const client = fakeClient();
    const invite = invitationLink(reset, project, "recovery")!;
    await expect(redeemInvitation(client, invite, "recovery")).resolves.toBe("owner");
    expect(client.auth.verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: "hashed" });
    await expect(redeemInvitation(fakeClient(false), invite, "recovery")).resolves.toBeNull();
    await expect(redeemInvitation(fakeClient(true, false), invite, "recovery")).resolves.toBeNull();
  });

  it("binds recovery redirects to the same verified owner session", async () => {
    const value = fragment.replace("invite", "recovery");
    expect(invitationFragment(fragment, "recovery")).toBeNull();
    expect(invitationFragment(value + "&error=expired", "recovery")).toBeNull();
    const reset = invitationFragment(value, "recovery")!;
    await expect(redeemInvitation(fakeClient(), reset, "recovery")).resolves.toBe("owner");
    await expect(redeemInvitation(fakeClient(true, true, "other"), reset, "recovery")).resolves.toBeNull();
  });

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
