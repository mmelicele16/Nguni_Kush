import Link from "next/link";
import type { Session } from "@/lib/types";
import CartLink from "@/components/cart/CartLink";

const NAV = [
  { href: "/#story", label: "Our Story" },
  { href: "/#preview", label: "Public Shelf" },
  { href: "/#how-it-works", label: "Membership" },
  { href: "/#faq", label: "FAQ" },
  { href: "/demo", label: "Demo Shop" },
];

export default function SiteHeader({ session }: { session: Session }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-forest-950/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="font-display text-xl tracking-wide text-bone-100">
          Nguni <span className="text-gold-500">Kush</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm text-bone-300 transition hover:text-gold-300"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          {session.access === "member" ? (
            <>
              <Link href="/account" className="hidden text-sm text-bone-300 hover:text-gold-300 sm:inline">
                My account
              </Link>
              <CartLink />
              <Link
                href="/menu"
                className="rounded-full bg-gold-500 px-4 py-2 text-sm font-semibold text-forest-950 hover:bg-gold-300"
              >
                Member Menu
              </Link>
            </>
          ) : session.access !== "guest" ? (
            <Link
              href="/account"
              className="rounded-full bg-gold-500 px-4 py-2 text-sm font-semibold text-forest-950 hover:bg-gold-300"
            >
              My account
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden text-sm text-bone-300 hover:text-gold-300 sm:inline"
              >
                Sign in
              </Link>
              <Link
                href="/join"
                className="rounded-full bg-gold-500 px-4 py-2 text-sm font-semibold text-forest-950 hover:bg-gold-300"
              >
                Join Free
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile nav — simple scrollable row, no JS needed */}
      <nav
        aria-label="Primary mobile"
        className="flex gap-6 overflow-x-auto border-t border-white/5 px-4 py-2 md:hidden"
      >
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="whitespace-nowrap text-xs text-bone-300 hover:text-gold-300"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
