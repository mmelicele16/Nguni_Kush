"use client";

import Link from "next/link";
import { DEMO_NOTICE } from "../data";
import { useDemoBasket } from "../basket";

/** Persistent notice + demo navigation. Sticky on every /demo page. */
export default function DemoShell() {
  const { count, hydrated } = useDemoBasket();

  return (
    <div className="sticky top-0 z-40">
      <div
        role="note"
        className="bg-gold-500 px-3 py-1.5 text-center text-[11px] font-bold uppercase leading-snug tracking-wide text-forest-950 sm:text-xs"
      >
        {DEMO_NOTICE}
      </div>
      <header className="border-b border-white/10 bg-forest-950/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/demo" className="font-display text-lg text-bone-100">
            Nguni <span className="text-gold-500">Kush</span>
            <span className="ml-2 rounded border border-gold-500/50 px-1.5 py-0.5 align-middle text-[10px] font-sans uppercase tracking-widest text-gold-300">
              Demo shop
            </span>
          </Link>
          <nav aria-label="Demo" className="flex items-center gap-4 text-sm">
            <Link href="/" className="hidden text-bone-300 hover:text-gold-300 sm:inline">
              Back to site
            </Link>
            <Link
              href="/demo/basket"
              className="relative rounded-full border border-gold-500/50 px-4 py-1.5 text-gold-300 transition hover:bg-gold-500 hover:text-forest-950"
            >
              Basket
              <span
                aria-live="polite"
                className="ml-2 inline-flex min-w-5 justify-center rounded-full bg-gold-500 px-1.5 text-xs font-semibold text-forest-950"
              >
                {hydrated ? count : 0}
              </span>
            </Link>
          </nav>
        </div>
      </header>
    </div>
  );
}
