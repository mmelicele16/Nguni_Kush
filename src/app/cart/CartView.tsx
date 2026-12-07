"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Field, inputClass } from "@/components/forms/Field";
import { MAX_LINE_QTY, priceLines } from "@/lib/cart";
import { useCart } from "@/lib/cart-context";
import {
  amountToFreeShipping,
  deliveryOptions,
  qualifiesForFreeShipping,
  resolveDelivery,
  type DeliveryMethod,
} from "@/lib/delivery";
import { FREE_SHIPPING_THRESHOLD_CENTS, formatZar } from "@/lib/money";
import type { Product } from "@/lib/types";
import { CITY_OPTIONS, isCityValue, zoneForCity, cityLabel } from "@/lib/zones";

const DELIVERY_KEY = "nk_delivery_v1";

interface SavedDelivery {
  city: string;
  suburb: string;
  method: string;
}

function loadDelivery(): SavedDelivery | null {
  try {
    const raw = window.localStorage.getItem(DELIVERY_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<SavedDelivery>;
    if (typeof v.city !== "string" || typeof v.suburb !== "string" || typeof v.method !== "string") return null;
    return { city: v.city, suburb: v.suburb.slice(0, 80), method: v.method };
  } catch {
    return null;
  }
}

export default function CartView({
  catalogue,
  defaultCity,
  defaultSuburb,
}: {
  catalogue: Product[];
  defaultCity: string;
  defaultSuburb: string;
}) {
  const { hydrated, lines, setQty, remove, clear } = useCart();
  const [city, setCity] = useState(isCityValue(defaultCity) ? defaultCity : "");
  const [suburb, setSuburb] = useState(defaultSuburb);
  const [requested, setRequested] = useState<DeliveryMethod | null>(null);
  const [restored, setRestored] = useState(false);

  // Restore the member's last delivery choice (falls back to their registered city).
  useEffect(() => {
    const saved = loadDelivery();
    if (saved && isCityValue(saved.city)) {
      setCity(saved.city);
      setSuburb(saved.suburb);
      setRequested(saved.method as DeliveryMethod);
    }
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    try {
      window.localStorage.setItem(DELIVERY_KEY, JSON.stringify({ city, suburb, method: requested ?? "" }));
    } catch {
      /* ignore */
    }
  }, [city, suburb, requested, restored]);

  const cart = useMemo(() => priceLines(lines, catalogue), [lines, catalogue]);
  const zone = isCityValue(city) ? zoneForCity(city) : null;

  const options = zone ? deliveryOptions(zone, cart.subtotalCents) : [];
  const chosen = zone ? resolveDelivery(zone, requested, cart.subtotalCents) : null;
  const deliveryCents = chosen?.feeCents ?? 0;
  const totalCents = cart.subtotalCents + deliveryCents;

  if (!hydrated) return <p className="text-bone-300">Loading your cart…</p>;

  if (lines.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-forest-900 p-12 text-center">
        <h2 className="font-display text-3xl text-bone-100">Your cart is empty</h2>
        <p className="mt-3 text-bone-300">Browse the member menu to add something.</p>
        <Link href="/menu" className="mt-6 inline-block rounded-full bg-gold-500 px-8 py-3 text-sm font-semibold text-forest-950 hover:bg-gold-300">
          Go to the menu
        </Link>
      </div>
    );
  }

  const standardSelected = chosen?.method === "nationwide_standard";
  const progress = Math.min(cart.subtotalCents / FREE_SHIPPING_THRESHOLD_CENTS, 1);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        {/* Items */}
        <ul className="space-y-4" aria-label="Cart items">
          {cart.items.map(({ product, qty, lineCents }) => (
            <li key={product.id} className="flex gap-4 rounded-2xl border border-white/10 bg-forest-900 p-4">
              <div aria-hidden="true" className={`h-20 w-20 shrink-0 rounded-xl bg-gradient-to-br sm:h-24 sm:w-24 ${product.tone}`} />
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="font-display text-lg text-bone-100">{product.name}</p>
                  <p className="text-xs text-bone-300/70">
                    {formatZar(product.priceCents)} · {product.unitLabel}
                  </p>
                  {(product.potencyLabel ?? product.dosageLabel) && (
                    <p className="mt-1 text-xs text-gold-300">{product.potencyLabel ?? product.dosageLabel}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="flex items-center rounded-full border border-white/15">
                    <button type="button" aria-label={`Decrease quantity of ${product.name}`}
                      onClick={() => setQty(product.id, qty - 1)} className="h-8 w-8 hover:text-gold-300">−</button>
                    <span className="w-8 text-center text-sm" aria-live="polite">{qty}</span>
                    <button type="button" aria-label={`Increase quantity of ${product.name}`}
                      disabled={qty >= MAX_LINE_QTY}
                      onClick={() => setQty(product.id, qty + 1)} className="h-8 w-8 hover:text-gold-300 disabled:opacity-30">+</button>
                  </div>
                  <p className="min-w-20 font-semibold text-gold-300 sm:w-24 sm:text-right">{formatZar(lineCents)}</p>
                  <button type="button" onClick={() => remove(product.id)}
                    aria-label={`Remove ${product.name}`}
                    className="text-xs text-bone-300/70 underline underline-offset-2 hover:text-gold-300">
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
          {cart.unavailable.map(({ line, product }) => (
            <li key={line.productId} className="flex items-center justify-between gap-4 rounded-2xl border border-red-400/30 bg-red-400/5 p-4">
              <p className="text-sm text-red-200">
                {product ? `${product.name} is sold out` : "An item is no longer available"} and isn&apos;t included in your total.
              </p>
              <button type="button" onClick={() => remove(line.productId)}
                className="text-xs text-red-200 underline underline-offset-2">
                Remove
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={clear}
              className="text-sm text-bone-300/70 underline underline-offset-2 hover:text-gold-300">
              Empty cart
            </button>
          </li>
        </ul>

        {/* Delivery */}
        <section aria-labelledby="delivery-h" className="rounded-2xl border border-white/10 bg-forest-900 p-6">
          <h2 id="delivery-h" className="font-display text-xl text-bone-100">Delivery</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="City" name="cart-city">
              <select id="cart-city" value={city}
                onChange={(e) => { setCity(e.target.value); setRequested(null); }}
                className={`${inputClass} border-white/15`}>
                <option value="">Select a city…</option>
                {CITY_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </Field>
            <Field label="Suburb or town" name="cart-suburb" value={suburb} maxLength={80}
              onChange={(e) => setSuburb(e.target.value)} placeholder="e.g. Sandton" />
          </div>

          {!zone ? (
            <p className="mt-5 text-sm text-bone-300">Choose a city to see your delivery options.</p>
          ) : (
            <fieldset className="mt-6 space-y-3">
              <legend className="sr-only">Delivery method</legend>
              {options.map((o) => {
                const on = chosen?.method === o.method;
                return (
                  <label key={o.method}
                    className={`flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-4 transition ${
                      on ? "border-gold-500 bg-gold-500/10" : "border-white/15 hover:border-gold-500/40"}`}>
                    <input type="radio" name="delivery-method" value={o.method} checked={on}
                      onChange={() => setRequested(o.method)} className="sr-only" />
                    <span>
                      <span className="block font-medium text-bone-100">{o.label}</span>
                      <span className="block text-xs text-bone-300">{o.eta}</span>
                    </span>
                    <span className="text-sm font-semibold text-gold-300">
                      {o.feeCents === 0 ? "Free" : formatZar(o.feeCents)}
                    </span>
                  </label>
                );
              })}
              {zone === "nationwide" && (
                <p className="text-xs text-bone-300/70">
                  Same-Day Express is available in Johannesburg, Pretoria, Cape Town and Durban.
                </p>
              )}
            </fieldset>
          )}
        </section>
      </div>

      {/* Summary */}
      <aside className="h-fit rounded-2xl border border-white/10 bg-forest-900 p-6 lg:sticky lg:top-24" aria-labelledby="sum-h">
        <h2 id="sum-h" className="font-display text-xl text-bone-100">Order summary</h2>

        {zone && standardSelected && cart.subtotalCents > 0 && (
          <div className="mt-4" aria-live="polite">
            <div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar"
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}
              aria-label="Progress to free shipping">
              <div className="h-full rounded-full bg-gold-500 transition-all" style={{ width: `${progress * 100}%` }} />
            </div>
            <p className="mt-2 text-xs text-bone-300">
              {qualifiesForFreeShipping(cart.subtotalCents)
                ? "You've unlocked free Standard shipping."
                : `Add ${formatZar(amountToFreeShipping(cart.subtotalCents))} more for free Standard shipping.`}
            </p>
          </div>
        )}

        <dl className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between text-bone-300">
            <dt>Subtotal ({cart.itemCount} {cart.itemCount === 1 ? "item" : "items"})</dt>
            <dd className="text-bone-100">{formatZar(cart.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between text-bone-300">
            <dt>Delivery{zone ? ` · ${cityLabel(city)}` : ""}</dt>
            <dd className="text-bone-100">
              {!zone ? "Choose a city" : deliveryCents === 0 ? "Free" : formatZar(deliveryCents)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-white/10 pt-3 text-base font-semibold text-gold-300">
            <dt>Total</dt>
            <dd>{formatZar(totalCents)}</dd>
          </div>
        </dl>

        <button type="button" disabled
          className="mt-6 w-full cursor-not-allowed rounded-full bg-gold-500/40 px-6 py-3 text-sm font-semibold text-forest-950/70">
          Checkout opens in the next release
        </button>
        <p className="mt-3 text-center text-xs text-bone-300/60">
          Prices are confirmed again at checkout.
        </p>
        <Link href="/menu" className="mt-3 block text-center text-xs text-bone-300 hover:text-gold-300">
          Continue shopping
        </Link>
      </aside>
    </div>
  );
}
