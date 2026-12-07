import Link from "next/link";

/** Shown to guests in place of prices / the full catalogue. */
export default function MemberLockBanner() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-gold-500/30 bg-gradient-to-br from-forest-800 to-forest-900 p-8 sm:p-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gold-500/10 blur-3xl"
      />
      <div className="relative grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-gold-500">Members only</p>
          <h3 className="mt-3 font-display text-3xl text-bone-100 sm:text-4xl">
            The full menu is behind the door.
          </h3>
          <p className="mt-3 max-w-xl text-bone-300">
            Botanicals, extracts, wellness edibles, pricing and ordering are reserved for verified
            members. Joining is free and takes about three minutes.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row md:flex-col">
          <Link
            href="/join"
            className="rounded-full bg-gold-500 px-7 py-3 text-center text-sm font-semibold text-forest-950 transition hover:bg-gold-300"
          >
            Join Free to Unlock Member Menu
          </Link>
          <Link
            href="/login"
            className="rounded-full border border-bone-300/30 px-7 py-3 text-center text-sm text-bone-100 transition hover:bg-forest-700"
          >
            Already a member? Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
