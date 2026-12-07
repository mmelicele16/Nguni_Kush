"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatZar } from "@/lib/money";
import { loadDemoOrder, type DemoOrderSnapshot } from "@/demo/basket";

export default function DemoConfirmationPage() {
  const [order, setOrder] = useState<DemoOrderSnapshot | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setOrder(loadDemoOrder());
    setReady(true);
  }, []);

  if (!ready) return <p className="text-bone-300">Loading…</p>;

  if (!order) {
    return (
      <div className="rounded-3xl border border-white/10 bg-forest-900 p-12 text-center">
        <h1 className="font-display text-3xl text-bone-100">No demo confirmation to show</h1>
        <Link
          href="/demo"
          className="mt-6 inline-block rounded-full bg-gold-500 px-8 py-3 text-sm font-semibold text-forest-950 hover:bg-gold-300"
        >
          Back to the demo menu
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-3xl border border-gold-500/40 bg-forest-900 p-8 text-center sm:p-12">
        <div
          aria-hidden="true"
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-gold-500 text-3xl text-gold-300"
        >
          ✓
        </div>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.3em] text-gold-500">
          Demonstration only
        </p>
        <h1 className="mt-2 font-display text-4xl text-bone-100">Demo complete</h1>
        <p className="mt-3 text-bone-300">
          This is a visual confirmation screen. <strong className="text-bone-100">No order was created</strong>,
          no payment was taken, and nothing will be prepared or delivered.
        </p>

        <p className="mt-6 inline-block rounded-full border border-gold-500/40 px-4 py-1.5 font-mono text-sm text-gold-300">
          Reference: {order.reference}
        </p>

        <ul className="mt-8 divide-y divide-white/10 text-left text-sm">
          {order.lines.map((l) => (
            <li key={l.name} className="flex justify-between gap-3 py-2">
              <span className="text-bone-300">
                {l.name} <span className="text-bone-300/60">× {l.qty}</span>
              </span>
              <span className="text-bone-100">{formatZar(l.unitCents * l.qty)}</span>
            </li>
          ))}
          <li className="flex justify-between py-2 text-bone-300">
            <span>Subtotal</span>
            <span>{formatZar(order.subtotalCents)}</span>
          </li>
          <li className="flex justify-between py-2 text-bone-300">
            <span>Sample {order.method === "delivery" ? "delivery" : "collection"} fee</span>
            <span>{order.deliveryCents === 0 ? "Free" : formatZar(order.deliveryCents)}</span>
          </li>
          <li className="flex justify-between py-2 text-bone-300">
            <span>Sample service fee</span>
            <span>{formatZar(order.serviceCents)}</span>
          </li>
          <li className="flex justify-between py-3 text-base font-semibold text-gold-300">
            <span>Illustrative total</span>
            <span>{formatZar(order.totalCents)}</span>
          </li>
        </ul>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/demo"
            className="rounded-full bg-gold-500 px-8 py-3 text-sm font-semibold text-forest-950 hover:bg-gold-300"
          >
            Back to the demo menu
          </Link>
          <Link
            href="/"
            className="rounded-full border border-bone-300/30 px-8 py-3 text-sm text-bone-100 hover:bg-forest-700"
          >
            Return to main site
          </Link>
        </div>
      </div>
    </div>
  );
}
