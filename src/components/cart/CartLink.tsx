"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart-context";

export default function CartLink() {
  const { count, hydrated } = useCart();
  const n = hydrated ? count : 0;
  return (
    <Link
      href="/cart"
      aria-label={`Cart, ${n} ${n === 1 ? "item" : "items"}`}
      className="flex items-center gap-2 rounded-full border border-gold-500/40 px-3 py-1.5 text-sm text-gold-300 transition hover:bg-gold-500 hover:text-forest-950"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6 6h15l-1.5 9h-12L6 6Zm0 0L5 3H2m7 17a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span aria-hidden="true" className="min-w-4 text-center text-xs font-semibold">{n}</span>
    </Link>
  );
}
