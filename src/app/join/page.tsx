import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { getSession } from "@/lib/session";
import JoinForm from "./JoinForm";

export const metadata: Metadata = { title: "Join" };

export default async function JoinPage() {
  const session = await getSession();
  if (session.access !== "guest") redirect("/account");

  return (
    <>
      <SiteHeader session={session} />
      <main className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <p className="text-xs uppercase tracking-[0.3em] text-gold-500">Membership</p>
        <h1 className="mt-3 font-display text-4xl text-bone-100">Join the collective</h1>
        <p className="mt-3 text-bone-300">
          Free to join. Four short steps, then we verify your ID by hand.
        </p>
        <div className="mt-10 rounded-3xl border border-white/10 bg-forest-900 p-6 sm:p-8">
          <JoinForm />
        </div>
        <p className="mt-6 text-center text-sm text-bone-300">
          Already a member?{" "}
          <Link href="/login" className="text-gold-300 underline underline-offset-2">Sign in</Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
