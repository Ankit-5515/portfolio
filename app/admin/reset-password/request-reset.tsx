"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@supabase/supabase-js";

export function RequestReset({project, publishableKey}: {project: string; publishableKey: string}) {
  const [status, setStatus] = useState<"ready" | "sending" | "sent" | "error" | "limited">("ready");

  async function request(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending" || status === "sent") return;
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") ?? "").trim();
    setStatus("sending");
    const client = createClient(project, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
        flowType: "implicit", storageKey: "studio-reset-" + crypto.randomUUID() }
    });
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: new URL("/admin/reset-password", window.location.origin).href
      });
      if (error) {
        setStatus(error.status === 429 ? "limited" : "error");
      } else {
        form.reset();
        setStatus("sent");
      }
    } catch {
      setStatus("error");
    } finally {
      void client.auth.dispose();
    }
  }

  return (
    <details className="studio-recovery">
      <summary>Need a new reset link?</summary>
      {status === "sent" ?
        <p role="status">If the address is registered, check your inbox. Copy the newest reset link without opening it and paste it above.</p> :
        <form className="form-stack" method="post" onSubmit={request}>
          <label>Studio email<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
          <button className="button" type="submit" disabled={status === "sending"}>
            {status === "sending" ? "Sending…" : "Send reset link"}
          </button>
          {status === "limited" && <p role="alert">Too many requests. Wait a minute before trying again.</p>}
          {status === "error" && <p role="alert">The email request failed. Check your connection and try again.</p>}
        </form>}
    </details>
  );
}
