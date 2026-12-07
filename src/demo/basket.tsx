"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getDemoProduct, type DemoProduct } from "./data";

/**
 * Frontend-only demo basket. Persists to localStorage on THIS browser only.
 * There is no network call anywhere in this file — by design.
 */

const BASKET_KEY = "nk_demo_basket_v1";
const ORDER_KEY = "nk_demo_last_order_v1";
const MAX_QTY = 20;

export interface BasketLine {
  productId: string;
  qty: number;
}

export interface DemoOrderSnapshot {
  reference: string;
  placedAt: string;
  lines: { name: string; qty: number; unitCents: number }[];
  subtotalCents: number;
  deliveryCents: number;
  serviceCents: number;
  totalCents: number;
  method: "delivery" | "collection";
}

interface BasketApi {
  hydrated: boolean;
  lines: BasketLine[];
  detailed: { product: DemoProduct; qty: number; lineCents: number }[];
  count: number;
  subtotalCents: number;
  add: (productId: string, qty?: number) => void;
  remove: (productId: string) => void;
  setQty: (productId: string, qty: number) => void;
  clear: () => void;
}

const BasketContext = createContext<BasketApi | null>(null);

function loadLines(): BasketLine[] {
  try {
    const raw = window.localStorage.getItem(BASKET_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (l): l is BasketLine =>
          typeof l === "object" &&
          l !== null &&
          typeof (l as BasketLine).productId === "string" &&
          Number.isInteger((l as BasketLine).qty) &&
          getDemoProduct((l as BasketLine).productId) !== undefined,
      )
      .map((l) => ({ productId: l.productId, qty: Math.min(Math.max(l.qty, 1), MAX_QTY) }));
  } catch {
    return [];
  }
}

export function DemoBasketProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<BasketLine[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setLines(loadLines());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(BASKET_KEY, JSON.stringify(lines));
    } catch {
      /* storage unavailable — basket just won't persist */
    }
  }, [lines, hydrated]);

  const add = useCallback((productId: string, qty = 1) => {
    if (!getDemoProduct(productId)) return;
    setLines((prev) => {
      const existing = prev.find((l) => l.productId === productId);
      if (existing) {
        return prev.map((l) =>
          l.productId === productId ? { ...l, qty: Math.min(l.qty + qty, MAX_QTY) } : l,
        );
      }
      return [...prev, { productId, qty: Math.min(qty, MAX_QTY) }];
    });
  }, []);

  const remove = useCallback((productId: string) => {
    setLines((prev) => prev.filter((l) => l.productId !== productId));
  }, []);

  const setQty = useCallback((productId: string, qty: number) => {
    setLines((prev) =>
      qty <= 0
        ? prev.filter((l) => l.productId !== productId)
        : prev.map((l) =>
            l.productId === productId ? { ...l, qty: Math.min(qty, MAX_QTY) } : l,
          ),
    );
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<BasketApi>(() => {
    const detailed = lines.flatMap((l) => {
      const product = getDemoProduct(l.productId);
      return product ? [{ product, qty: l.qty, lineCents: product.priceCents * l.qty }] : [];
    });
    return {
      hydrated,
      lines,
      detailed,
      count: detailed.reduce((n, d) => n + d.qty, 0),
      subtotalCents: detailed.reduce((n, d) => n + d.lineCents, 0),
      add,
      remove,
      setQty,
      clear,
    };
  }, [lines, hydrated, add, remove, setQty, clear]);

  return <BasketContext.Provider value={value}>{children}</BasketContext.Provider>;
}

export function useDemoBasket(): BasketApi {
  const ctx = useContext(BasketContext);
  if (!ctx) throw new Error("useDemoBasket must be used inside <DemoBasketProvider>");
  return ctx;
}

/* ---- Sample fee model (illustrative; not a real pricing engine) ---- */
export const DEMO_FREE_DELIVERY_CENTS = 85_000;
export const DEMO_DELIVERY_FEE_CENTS = 6_500;
export const DEMO_SERVICE_FEE_CENTS = 1_500;

export function sampleFees(subtotalCents: number, method: "delivery" | "collection") {
  const deliveryCents =
    method === "collection" || subtotalCents === 0 || subtotalCents >= DEMO_FREE_DELIVERY_CENTS
      ? 0
      : DEMO_DELIVERY_FEE_CENTS;
  const serviceCents = subtotalCents === 0 ? 0 : DEMO_SERVICE_FEE_CENTS;
  const totalCents = subtotalCents + deliveryCents + serviceCents;
  // Illustrative VAT already included in prices (15%).
  const vatIncludedCents = Math.round((totalCents * 15) / 115);
  return { deliveryCents, serviceCents, totalCents, vatIncludedCents };
}

/* ---- Last demo "order" snapshot: local display only, fictional ---- */
export function saveDemoOrder(order: DemoOrderSnapshot): void {
  try {
    window.localStorage.setItem(ORDER_KEY, JSON.stringify(order));
  } catch {
    /* ignore */
  }
}

export function loadDemoOrder(): DemoOrderSnapshot | null {
  try {
    const raw = window.localStorage.getItem(ORDER_KEY);
    return raw ? (JSON.parse(raw) as DemoOrderSnapshot) : null;
  } catch {
    return null;
  }
}
