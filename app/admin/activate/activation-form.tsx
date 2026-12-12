"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { invitationFragment, passwordLink, redeemInvitation, verifyOwner, type PasswordFlow } from "./invitation";
import { RequestReset } from "../reset-password/request-reset";

const project = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const invalid = "This link may have expired or already been used. Try the full address from the tab it opened, or request a new link.";

export function ActivationForm({ flow = "invite" }: { flow?: PasswordFlow }) {
  const recovery = flow === "recovery";
  const [step, setStep] = useState<"checking" | "link" | "password" | "done">("checking");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const active = useRef<{ client: SupabaseClient; id: string } | null>(null);
  const fragment = useRef<string | null>(null);
  const mounted = useRef(false);

  async function openInvite(value: string, fromEmail: boolean, expected: PasswordFlow) {
    if (!project || !key) return;
    setError("");
    setStep("checking");
    const invite = fromEmail ? passwordLink(value, project, expected, window.location.origin) : invitationFragment(value, expected);
    if (!invite) {
      setError(fromEmail
        ? "Use the full link from the latest " + (expected === "recovery" ? "password reset" : "invitation") + " email or the complete address it opened."
        : invalid);
      setStep("link");
      return;
    }
    let client: SupabaseClient | undefined;
    try {
      client = createClient(project, key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
          storageKey: "studio-invitation-" + crypto.randomUUID() }
      });
      const id = await redeemInvitation(client, invite, expected);
      if (!id || !mounted.current) throw new Error();
      active.current = { client, id };
      setStep("password");
    } catch {
      void client?.auth.dispose();
      if (mounted.current) {
        setError(invalid);
        setStep("link");
      }
    }
  }

  useLayoutEffect(() => {
    if (!project || !key) return;
    mounted.current = true;
    // Opening another email link in this same tab can change only the hash.
    // Start a clean session so the first link cannot remain active.
    function onNewLink() {
      const params = new URLSearchParams(window.location.hash.slice(1));
      if (params.has("access_token") || params.has("error") || params.has("error_code")) {
        window.location.reload();
      }
    }
    window.addEventListener("hashchange", onNewLink);
    // Scrub credentials before paint. Keep a single copy through React's Strict Mode replay.
    fragment.current ??= window.location.hash;
    if (window.location.hash || window.location.search) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const value = fragment.current;
      fragment.current = "";
      if (value) void openInvite(value, false, flow);
      else setStep("link");
    });
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", onNewLink);
      mounted.current = false;
      void active.current?.client.auth.dispose();
      active.current = null;
    };
  }, [flow]);

  function submitLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const value = (form.elements.namedItem("invitation") as HTMLInputElement).value;
    form.reset();
    void openInvite(value, true, flow);
  }

  async function setPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const session = active.current;
    if (!session || saving) return;
    const form = event.currentTarget;
    const password = (form.elements.namedItem("password") as HTMLInputElement).value;
    const confirm = (form.elements.namedItem("confirm") as HTMLInputElement).value;
    if (password !== confirm) {
      setError("The passwords don’t match. Enter them again.");
      return;
    }
    setSaving(true);
    setError("");
    const { client, id } = session;
    try {
      if (!await verifyOwner(client, id, flow) || active.current !== session) throw new Error();
      const { data, error } = await client.auth.updateUser({ password });
      if (error || data.user?.id !== id) {
        setError("Couldn’t save that password. Try a different password or a new email link.");
        return;
      }
      form.reset();
      active.current = null;
      setStep("done");
      // Revoke this temporary session only, leaving any other signed-in devices alone.
      void client.auth.signOut({ scope: "local" }).catch(() => {}).finally(() => client.auth.dispose());
    } catch {
      void client.auth.dispose();
      active.current = null;
      setStep("link");
      setError(invalid);
    } finally {
      setSaving(false);
    }
  }

  if (!project || !key) return <p>Open this page on the live portfolio to set your password.</p>;
  if (step === "checking") return <p role="status">Checking your link…</p>;
  if (step === "done") return (
    <div className="form-stack">
      <p role="status">Your password is ready. Sign in with your Studio email address.</p>
      <Link href="/admin/login" className="button primary">Sign in to Studio</Link>
    </div>
  );
  if (step === "link") return (
    <>
    <form className="form-stack" method="post" onSubmit={submitLink} autoComplete="off">
      <p>Paste the {recovery ? "reset" : "invitation"} link from your email. If you opened it and landed on the wrong page, copy the full address from that tab instead.</p>
      <label>{recovery ? "Reset link or redirect address" : "Invitation link or redirect address"}
        <input id="invitation" type="password" autoComplete="off" required maxLength={16384} spellCheck={false} />
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="button primary">{recovery ? "Verify reset link" : "Verify invitation"}</button>
    </form>
    {recovery ? <RequestReset project={project} publishableKey={key} /> : <Link className="text-link" href="/admin/reset-password">Already verified? Reset your password</Link>}
    </>
  );
  return (
    <form className="form-stack" method="post" onSubmit={setPassword}>
      <p>Choose a password with at least 12 characters for your Studio account.</p>
      <label>New password
        <input id="password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required />
      </label>
      <label>Confirm password
        <input id="confirm" type="password" autoComplete="new-password" minLength={12} maxLength={256} required />
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="button primary" disabled={saving}>{saving ? "Saving…" : "Set password"}</button>
    </form>
  );
}
