import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Check your email" };

export default async function CheckEmailPage() {
  const session = await getSession();
  return (
    <>
      <SiteHeader session={session} />
      <main className="mx-auto max-w-lg px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-4xl text-bone-100">Check your email</h1>
        <p className="mt-4 text-bone-300">
          If that address can be registered, we&apos;ve sent a confirmation link. Confirm it, then sign
          in. Your membership will show as pending until our team verifies your ID.
        </p>
        <Link href="/login" className="mt-8 inline-block rounded-full bg-gold-500 px-8 py-3 text-sm font-semibold text-forest-950 hover:bg-gold-300">
          Go to sign in
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
