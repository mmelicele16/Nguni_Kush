import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { getSession } from "@/lib/session";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const session = await getSession();
  if (session.access !== "guest") redirect("/account");

  return (
    <>
      <SiteHeader session={session} />
      <main className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <h1 className="font-display text-4xl text-bone-100">Member sign in</h1>
        <div className="mt-8 rounded-3xl border border-white/10 bg-forest-900 p-6 sm:p-8">
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-sm text-bone-300">
          Not a member yet?{" "}
          <Link href="/join" className="text-gold-300 underline underline-offset-2">Join free</Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
