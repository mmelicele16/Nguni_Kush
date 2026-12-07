"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatZar } from "@/lib/money";
import {
  DEMO_FREE_DELIVERY_CENTS,
  sampleFees,
  saveDemoOrder,
  useDemoBasket,
  type DemoOrderSnapshot,
} from "@/demo/basket";

type Method = "delivery" | "collection";

// Fictional persona. These are display-only values — there are no inputs for
// real personal data anywhere on this page.
const DEMO_MEMBER = {
  name: "Thandi Demo",
  number: "DEMO-0001",
  status: "Sample active member",
  email: "thandi@example.invalid",
  phone: "+27 00 000 0000",
};
const DEMO_ADDRESS = "12 Sample Street, Exampleville, 0000 (fictional)";
const DEMO_COLLECTION_POINT = "Demo Collection Point, 1 Placeholder Road (fictional)";

function demoReference(): string {
  const n = Math.floor(Math.random() * 9000) + 1000;
  return `DEMO-${n}`;
}

export default function DemoCheckoutPage() {
  const router = useRouter();
  const { hydrated, detailed, subtotalCents, clear } = useDemoBasket();
  const [method, setMethod] = useState<Method>("delivery");

  if (!hydrated) return <p className="text-bone-300">Loading…</p>;

  if (detailed.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-forest-900 p-12 text-center">
        <h1 className="font-display text-3xl text-bone-100">Nothing to check out</h1>
        <p className="mt-3 text-bone-300">Add some demo products first.</p>
        <Link
          href="/demo"
          className="mt-6 inline-block rounded-full bg-gold-500 px-8 py-3 text-sm font-semibold text-forest-950 hover:bg-gold-300"
        >
          Browse the demo menu
        </Link>
      </div>
    );
  }

  const fees = sampleFees(subtotalCents, method);

  function placeDemoOrder() {
    const order: DemoOrderSnapshot = {
      reference: demoReference(),
      placedAt: new Date().toISOString(),
      lines: detailed.map((d) => ({
        name: d.product.name,
        qty: d.qty,
        unitCents: d.product.priceCents,
      })),
      subtotalCents,
      deliveryCents: fees.deliveryCents,
      serviceCents: fees.serviceCents,
      totalCents: fees.totalCents,
      method,
    };
    // Local-only: no network request, no backend, no real order.
    saveDemoOrder(order);
    clear();
    router.push("/demo/confirmation");
  }

  const card = "rounded-2xl border border-white/10 bg-forest-900 p-6";
  const h2 = "font-display text-xl text-bone-100";

  return (
    <>
      <h1 className="font-display text-4xl text-bone-100">Mock checkout</h1>
      <p className="mt-2 text-sm text-bone-300">
        Everything below is fictional and read-only. No personal, payment, identity or address
        details are requested or stored.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* 1. Member */}
          <section className={card} aria-labelledby="co-member">
            <h2 id="co-member" className={h2}>1 · Member information</h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              {[
                ["Name", DEMO_MEMBER.name],
                ["Member no.", DEMO_MEMBER.number],
                ["Status", DEMO_MEMBER.status],
                ["Email", DEMO_MEMBER.email],
                ["Phone", DEMO_MEMBER.phone],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs uppercase tracking-wider text-bone-300/60">{k}</dt>
                  <dd className="text-bone-100">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* 2. Delivery or collection */}
          <section className={card} aria-labelledby="co-delivery">
            <h2 id="co-delivery" className={h2}>2 · Delivery or collection</h2>
            <fieldset className="mt-4 grid gap-3 sm:grid-cols-2">
              <legend className="sr-only">Preference</legend>
              {(
                [
                  ["delivery", "Demo delivery", `Free over ${formatZar(DEMO_FREE_DELIVERY_CENTS)}`],
                  ["collection", "Demo collection", "No delivery fee"],
                ] as const
              ).map(([id, label, hint]) => (
                <label
                  key={id}
                  className={`cursor-pointer rounded-xl border p-4 transition ${
                    method === id
                      ? "border-gold-500 bg-gold-500/10"
                      : "border-white/15 hover:border-gold-500/40"
                  }`}
                >
                  <input
                    type="radio"
                    name="method"
                    value={id}
                    checked={method === id}
                    onChange={() => setMethod(id)}
                    className="sr-only"
                  />
                  <span className="block font-medium text-bone-100">{label}</span>
                  <span className="block text-xs text-bone-300">{hint}</span>
                </label>
              ))}
            </fieldset>
            <p className="mt-4 text-sm text-bone-300">
              <span className="text-bone-300/60">
                {method === "delivery" ? "Sample address: " : "Sample collection point: "}
              </span>
              {method === "delivery" ? DEMO_ADDRESS : DEMO_COLLECTION_POINT}
            </p>
          </section>

          {/* 3. Payment (visual only) */}
          <section className={card} aria-labelledby="co-payment">
            <h2 id="co-payment" className={h2}>3 · Payment</h2>
            <div className="mt-4 flex items-center gap-4 rounded-xl border border-dashed border-gold-500/40 p-4">
              <div
                aria-hidden="true"
                className="flex h-10 w-16 items-center justify-center rounded-md bg-gradient-to-br from-forest-700 to-forest-800 text-[10px] font-bold tracking-widest text-gold-300"
              >
                DEMO
              </div>
              <p className="text-sm text-bone-300">
                Illustration only. No payment method is collected and no payment is attempted.
              </p>
            </div>
          </section>
        </div>

        {/* Summary */}
        <aside className={`${card} h-fit lg:sticky lg:top-28`} aria-labelledby="co-summary">
          <h2 id="co-summary" className={h2}>Demo order summary</h2>
          <ul className="mt-4 divide-y divide-white/10 text-sm">
            {detailed.map(({ product, qty, lineCents }) => (
              <li key={product.id} className="flex justify-between gap-3 py-2">
                <span className="text-bone-300">
                  {product.name} <span className="text-bone-300/60">× {qty}</span>
                </span>
                <span className="text-bone-100">{formatZar(lineCents)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-white/10 pt-4 text-sm">
            <div className="flex justify-between text-bone-300">
              <dt>Subtotal</dt>
              <dd>{formatZar(subtotalCents)}</dd>
            </div>
            <div className="flex justify-between text-bone-300">
              <dt>Sample {method === "delivery" ? "delivery" : "collection"} fee</dt>
              <dd>{fees.deliveryCents === 0 ? "Free" : formatZar(fees.deliveryCents)}</dd>
            </div>
            <div className="flex justify-between text-bone-300">
              <dt>Sample service fee</dt>
              <dd>{formatZar(fees.serviceCents)}</dd>
            </div>
            <div className="flex justify-between border-t border-white/10 pt-3 text-base font-semibold text-gold-300">
              <dt>Illustrative total</dt>
              <dd>{formatZar(fees.totalCents)}</dd>
            </div>
            <div className="flex justify-between text-xs text-bone-300/60">
              <dt>Illustrative VAT included (15%)</dt>
              <dd>{formatZar(fees.vatIncludedCents)}</dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={placeDemoOrder}
            className="mt-6 w-full rounded-full bg-gold-500 px-6 py-3 text-sm font-semibold text-forest-950 transition hover:bg-gold-300"
          >
            Complete demo (no real order)
          </button>
          <Link
            href="/demo/basket"
            className="mt-3 block text-center text-xs text-bone-300 hover:text-gold-300"
          >
            Back to basket
          </Link>
        </aside>
      </div>
    </>
  );
}
