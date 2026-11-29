"use client";
import { useRouter } from "next/navigation";
export function SignOutButton() {
  const router = useRouter();
  async function signOut() {
    const csrf = document.cookie.split("; ").find((entry) => entry.startsWith("nguni_dev_csrf="))?.split("=")[1] ?? "";
    const response = await fetch("/api/dev/auth/sign-out", { method: "POST", headers: { "X-CSRF-Token": decodeURIComponent(csrf) } });
    if (response.ok) router.push("/sign-in");
  }
  return <button className="button button--outline" type="button" onClick={signOut}>Sign out</button>;
}
