import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { AGREEMENT_POINTS, AGREEMENT_VERSION } from "@/lib/agreement";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Terms & Membership Agreement" };

export default async function TermsPage() {
  const session = await getSession();
  return (
    <>
      <SiteHeader session={session} />
      <main className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <p className="rounded-xl border border-gold-500/40 bg-gold-500/10 p-4 text-sm text-gold-300">
          <strong>Draft placeholder.</strong> This text has not been reviewed by an attorney and must
          be replaced before real sign-ups. Version: {AGREEMENT_VERSION}.
        </p>
        <h1 className="mt-8 font-display text-4xl text-bone-100">Membership Agreement</h1>
        <ul className="mt-6 list-disc space-y-4 pl-6 text-bone-300">
          {AGREEMENT_POINTS.map((p) => <li key={p}>{p}</li>)}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
