import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Privacy Policy (POPIA)" };

const ITEMS: [string, string][] = [
  ["What we collect", "Name, email, mobile number, delivery suburb and city, date of birth, and a copy of your identity document."],
  ["Why", "To verify you are 18 or older, confirm your identity, operate your membership and deliver orders."],
  ["Your ID document", "Stored in private, access-controlled storage. Only authorised staff can view it, only for verification. It is never shown publicly."],
  ["Retention", "[To be confirmed with legal counsel] — the ID document is deleted after a fixed period following verification."],
  ["Your rights", "Under POPIA you may ask to access, correct or delete your personal information. Contact the Information Officer: [to be appointed]."],
];

export default async function PrivacyPage() {
  const session = await getSession();
  return (
    <>
      <SiteHeader session={session} />
      <main className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <p className="rounded-xl border border-gold-500/40 bg-gold-500/10 p-4 text-sm text-gold-300">
          <strong>Draft placeholder.</strong> Outline only. It must be completed and approved by a
          POPIA-aware attorney before real sign-ups.
        </p>
        <h1 className="mt-8 font-display text-4xl text-bone-100">Privacy Policy</h1>
        <dl className="mt-6 space-y-6">
          {ITEMS.map(([k, v]) => (
            <div key={k}>
              <dt className="font-semibold text-bone-100">{k}</dt>
              <dd className="mt-1 text-bone-300">{v}</dd>
            </div>
          ))}
        </dl>
      </main>
      <SiteFooter />
    </>
  );
}
