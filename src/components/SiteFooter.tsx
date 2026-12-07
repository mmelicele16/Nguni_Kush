import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="border-t border-white/5 bg-forest-900">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <p className="font-display text-xl">
            Nguni <span className="text-gold-500">Kush</span>
          </p>
          <p className="mt-3 text-sm text-bone-300">
            A private, members-only botanical wellness and lifestyle collective. South Africa.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-2 text-sm text-bone-300">
          <Link href="/#story" className="hover:text-gold-300">Our Story</Link>
          <Link href="/#faq" className="hover:text-gold-300">FAQ</Link>
          <Link href="/terms" className="hover:text-gold-300">Terms</Link>
          <Link href="/privacy" className="hover:text-gold-300">Privacy (POPIA)</Link>
          <Link href="/join" className="hover:text-gold-300">Become a member</Link>
          <Link href="/login" className="hover:text-gold-300">Member sign in</Link>
        </nav>
        <p className="text-xs leading-relaxed text-bone-300/70">
          For adults 18+ only. Not for resale. Statements on this site have not been evaluated by
          any regulator and are not medical advice; nothing here is intended to diagnose, treat or
          cure any condition. Speak to a healthcare professional before use. Please keep products
          out of reach of children and never drive under the influence.
        </p>
      </div>
      <div className="border-t border-white/5 py-4 text-center text-xs text-bone-300/60">
        © {new Date().getFullYear()} Nguni Kush. All rights reserved.
      </div>
    </footer>
  );
}
