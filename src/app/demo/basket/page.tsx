"use client";

import Link from "next/link";
import { formatZar } from "@/lib/money";
import { DEMO_CATEGORY_LABEL } from "@/demo/data";
import { useDemoBasket } from "@/demo/basket";
import ProductArt from "@/demo/components/ProductArt";

export default function DemoBasketPage() {
  const { hydrated, detailed, subtotalCents, setQty, remove, clear } = useDemoBasket();

  if (!hydrated) {
    return <p className="text-bone-300">Loading basket…</p>;
  }

  if (detailed.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-forest-900 p-12 text-center">
        <h1 className="font-display text-3xl text-bone-100">Your demo basket is empty</h1>
        <p className="mt-3 text-bone-300">Add a few fictional products to try the flow.</p>
        <Link
          href="/demo"
          className="mt-6 inline-block rounded-full bg-gold-500 px-8 py-3 text-sm font-semibold text-forest-950 hover:bg-gold-300"
        >
          Browse the demo menu
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="font-display text-4xl text-bone-100">Demo basket</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <ul className="space-y-4">
          {detailed.map(({ product, qty, lineCents }) => (
            <li
              key={product.id}
              className="flex gap-4 rounded-2xl border border-white/10 bg-forest-900 p-4"
            >
              <Link
                href={`/demo/product/${product.slug}`}
                className="h-24 w-28 shrink-0 overflow-hidden rounded-xl"
              >
                <ProductArt category={product.category} colors={product.colors} label={product.name} />
              </Link>
              <div className="flex flex-1 flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-[11px] uppercase tracking-widest text-moss-300">
                    {DEMO_CATEGORY_LABEL[product.category]}
                  </p>
                  <p className="font-display text-lg text-bone-100">{product.name}</p>
                  <p className="text-xs text-bone-300/70">
                    {formatZar(product.priceCents)} · {product.unit}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center rounded-full border border-white/15">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${product.name}`}
                      onClick={() => setQty(product.id, qty - 1)}
                      className="h-8 w-8 text-bone-100 hover:text-gold-300"
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-sm" aria-live="polite">{qty}</span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${product.name}`}
                      onClick={() => setQty(product.id, qty + 1)}
                      className="h-8 w-8 text-bone-100 hover:text-gold-300"
                    >
                      +
                    </button>
                  </div>
                  <p className="w-24 text-right font-semibold text-gold-300">{formatZar(lineCents)}</p>
                  <button
                    type="button"
                    onClick={() => remove(product.id)}
                    className="text-xs text-bone-300/70 underline underline-offset-2 hover:text-gold-300"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={clear}
              className="text-sm text-bone-300/70 underline underline-offset-2 hover:text-gold-300"
            >
              Clear demo basket
            </button>
          </li>
        </ul>

        <aside className="h-fit rounded-2xl border border-white/10 bg-forest-900 p-6 lg:sticky lg:top-28">
          <h2 className="font-display text-xl text-bone-100">Demo summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between text-bone-300">
              <dt>Demo subtotal</dt>
              <dd className="text-bone-100">{formatZar(subtotalCents)}</dd>
            </div>
            <div className="flex justify-between text-bone-300/70">
              <dt>Fees</dt>
              <dd>Shown at checkout</dd>
            </div>
          </dl>
          <Link
            href="/demo/checkout"
            className="mt-6 block rounded-full bg-gold-500 px-6 py-3 text-center text-sm font-semibold text-forest-950 hover:bg-gold-300"
          >
            Continue to mock checkout
          </Link>
          <Link
            href="/demo"
            className="mt-3 block text-center text-xs text-bone-300 hover:text-gold-300"
          >
            Keep browsing
          </Link>
        </aside>
      </div>
    </>
  );
}
