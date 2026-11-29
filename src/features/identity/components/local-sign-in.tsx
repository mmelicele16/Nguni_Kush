"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

export function LocalSignIn() {
  const searchParams = useSearchParams();
  const [bootstrap, setBootstrap] = useState<boolean | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  useEffect(() => {
    fetch("/api/dev/auth/status", { cache: "no-store" }).then((response) => response.json()).then((value) => setBootstrap(Boolean(value.available && value.bootstrapRequired))).catch(() => { setBootstrap(false); setMessage("Local sign-in is unavailable."); });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const form = new FormData(event.currentTarget);
    const endpoint = bootstrap ? "/api/dev/auth/bootstrap" : "/api/dev/auth/sign-in";
    const payload = bootstrap ? { username: form.get("username"), displayName: form.get("displayName"), password: form.get("password") } : { username: form.get("username"), password: form.get("password") };
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "Could not continue.");
      if (bootstrap) { setBootstrap(false); setMessage("Administrator created. Sign in with those details."); }
      else {
        const requested = searchParams.get("returnTo");
        const suggested = typeof result.defaultPath === "string" ? result.defaultPath : "/workspace";
        // Only allow same-origin path references; reject protocol-relative and slash/backslash tricks.
        const safe = requested && requested.startsWith("/") && !requested.startsWith("//") && !requested.includes("\\") ? requested : suggested;
        window.location.assign(safe);
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not continue."); }
    finally { setBusy(false); }
  }

  const expired = searchParams.get("session") === "expired";
  return <main className="local-auth-page"><section className="local-auth-panel">
    <p className="eyebrow">Nguni_Kush · local development</p><h1>{bootstrap ? "Create the local administrator" : "Welcome back"}</h1>
    <p>{bootstrap ? "One-time setup for this machine. Credentials remain in the ignored local SQLite database." : "Sign in with a local development identity. This is not production authentication."}</p>
    {expired ? <p role="status" className="local-auth-message">Your local session ended. Sign in again to continue.</p> : null}
    {searchParams.get("access") === "not-assigned" ? <p role="status" className="local-auth-message">This local account has no assigned workspace. Ask the local administrator to assign access.</p> : null}
    {bootstrap === null ? <p role="status">Checking local setup…</p> : <form className="management-form" onSubmit={submit}>
      <label className="form-field">Username or email<input name="username" autoComplete="username" minLength={3} maxLength={64} required /></label>
      {bootstrap ? <label className="form-field">Display name<input name="displayName" autoComplete="name" minLength={2} maxLength={120} required /></label> : null}
      <label className="form-field">Password<span className="auth-password-control"><input name="password" type={showPassword ? "text" : "password"} autoComplete={bootstrap ? "new-password" : "current-password"} minLength={bootstrap ? 14 : 1} maxLength={256} required /><button className="button-secondary" type="button" aria-pressed={showPassword} onClick={() => setShowPassword((current) => !current)}>{showPassword ? "Hide" : "Show"}</button></span></label>
      {message ? <p role="status" className="local-auth-message">{message}</p> : null}
      <button className="button-primary" disabled={busy || bootstrap === null}>{busy ? "Please wait…" : bootstrap ? "Create administrator" : "Sign in"}</button>
    </form>}
    <Link href="/">Return to customer preview</Link><small>Local only · no external identity provider is connected.</small>
  </section></main>;
}
