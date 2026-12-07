import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { MOCK_AUTH_ALLOWED } from "@/lib/config";
import { getSession } from "@/lib/session";
import { devApproveAction, signOutAction } from "./actions";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

const COPY = {
  pending_verification: {
    label: "Pending verification",
    tone: "text-gold-300 border-gold-500/40 bg-gold-500/10",
    body: "Thanks — we have your application. Our team reviews every ID by hand, usually within one business day. You'll get an email when your status changes.",
  },
  active_member: {
    label: "Active member",
    tone: "text-moss-300 border-moss-500/40 bg-moss-500/10",
    body: "You're verified. The full member menu is unlocked.",
  },
  suspended: {
    label: "Suspended",
    tone: "text-red-200 border-red-400/40 bg-red-400/10",
    body: "Your membership is currently suspended. Please contact us for help.",
  },
  rejected: {
    label: "Not approved",
    tone: "text-red-200 border-red-400/40 bg-red-400/10",
    body: "We couldn't verify your application. Please contact us if you think this is a mistake.",
  },
  expired: {
    label: "Expired",
    tone: "text-red-200 border-red-400/40 bg-red-400/10",
    body: "Your membership has expired. Please contact us to renew.",
  },
} as const;

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const [session, { welcome }] = await Promise.all([getSession(), searchParams]);
  if (session.access === "guest" || !session.status) redirect("/login");

  const info = COPY[session.status];

  return (
    <>
      <SiteHeader session={session} />
      <main className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        {welcome && (
          <p role="status" className="mb-6 rounded-xl border border-moss-500/40 bg-moss-500/10 p-4 text-sm text-moss-300">
            Application received. Welcome to Nguni Kush{session.displayName ? `, ${session.displayName}` : ""}.
          </p>
        )}
        <h1 className="font-display text-4xl text-bone-100">My account</h1>

        <div className="mt-8 rounded-3xl border border-white/10 bg-forest-900 p-6 sm:p-8">
          <p className="text-xs uppercase tracking-widest text-bone-300/60">Membership status</p>
          <p className={`mt-2 inline-block rounded-full border px-4 py-1 text-sm font-semibold ${info.tone}`}>
            {info.label}
          </p>
          <p className="mt-4 text-sm leading-relaxed text-bone-300">{info.body}</p>

          <div className="mt-8 flex flex-wrap gap-3">
            {session.access === "member" && (
              <Link href="/menu" className="rounded-full bg-gold-500 px-6 py-2.5 text-sm font-semibold text-forest-950 hover:bg-gold-300">
                Open member menu
              </Link>
            )}
            <form action={signOutAction}>
              <button type="submit" className="rounded-full border border-bone-300/30 px-6 py-2.5 text-sm text-bone-100 hover:bg-forest-700">
                Sign out
              </button>
            </form>
          </div>
        </div>

        {MOCK_AUTH_ALLOWED && session.status === "pending_verification" && (
          <form
            action={devApproveAction}
            className="mt-6 rounded-2xl border border-dashed border-gold-500/40 p-5"
          >
            <p className="text-xs font-bold uppercase tracking-widest text-gold-500">Dev tools · mock mode only</p>
            <p className="mt-2 text-xs text-bone-300">
              Real approval will be done by staff after reviewing the ID (Milestone 5). This button
              doesn&apos;t exist in production.
            </p>
            <button type="submit" className="mt-3 rounded-full border border-gold-500/50 px-5 py-2 text-xs text-gold-300 hover:bg-gold-500 hover:text-forest-950">
              Approve me (dev)
            </button>
          </form>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
