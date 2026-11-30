"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function SignOutButton({ onSignedOut }: { onSignedOut?: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function signOut() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    const csrf = document.cookie.split("; ").find((entry) => entry.startsWith("nguni_dev_csrf="))?.split("=")[1] ?? "";
    try {
      const response = await fetch("/api/dev/auth/sign-out", { method: "POST", headers: { "X-CSRF-Token": decodeURIComponent(csrf) } });
      if (!response.ok) throw new Error("Sign-out could not be confirmed. Refresh and try again.");
      onSignedOut?.();
      router.replace("/sign-in?session=signed-out");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign-out could not be confirmed.");
      setBusy(false);
    }
  }
  return <div className="sign-out-control"><button className="button button--outline" type="button" onClick={signOut} disabled={busy}>{busy ? "Signing out…" : "Sign out"}</button>{message ? <p role="alert">{message}</p> : null}</div>;
}
