import type { Product } from "./types";

/**
 * Cart pricing — PURE. A cart is only {productId, qty}; prices are ALWAYS
 * looked up from the catalogue, never stored client-side. Server-side checkout
 * (M5) reuses `priceLines` against the database catalogue.
 */

export const MAX_LINE_QTY = 10;

export interface CartLine {
  productId: string;
  qty: number;
}

export interface PricedLine {
  product: Product;
  qty: number;
  lineCents: number;
}

export interface PricedCart {
  items: PricedLine[];
  /** Lines whose product no longer exists or is sold out. Excluded from totals. */
  unavailable: { line: CartLine; product?: Product }[];
  subtotalCents: number;
  itemCount: number;
}

export function clampQty(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(Math.max(Math.trunc(n), 1), MAX_LINE_QTY);
}

/** Parse untrusted (localStorage) data into well-formed, de-duplicated lines. */
export function sanitiseLines(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Map<string, number>();
  for (const l of raw) {
    if (typeof l !== "object" || l === null) continue;
    const { productId, qty } = l as Partial<CartLine>;
    if (typeof productId !== "string" || productId.length === 0 || productId.length > 64) continue;
    // Drop non-positive quantities rather than "repairing" them into an item
    // the user never asked for.
    if (typeof qty !== "number" || !Number.isFinite(qty) || Math.trunc(qty) < 1) continue;
    seen.set(productId, clampQty((seen.get(productId) ?? 0) + Math.trunc(qty)));
  }
  return [...seen].map(([productId, qty]) => ({ productId, qty }));
}

export function priceLines(lines: CartLine[], catalogue: Product[]): PricedCart {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const items: PricedLine[] = [];
  const unavailable: PricedCart["unavailable"] = [];

  for (const line of lines) {
    const product = byId.get(line.productId);
    if (!product || !product.inStock) {
      unavailable.push({ line, product });
      continue;
    }
    const qty = clampQty(line.qty);
    items.push({ product, qty, lineCents: product.priceCents * qty });
  }

  return {
    items,
    unavailable,
    subtotalCents: items.reduce((n, i) => n + i.lineCents, 0),
    itemCount: items.reduce((n, i) => n + i.qty, 0),
  };
}
