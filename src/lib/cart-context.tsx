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
import { MAX_LINE_QTY, clampQty, sanitiseLines, type CartLine } from "./cart";

/**
 * Member cart. Stores ONLY {productId, qty} in localStorage — never prices or
 * product data — so a tampered cart can't change what anything costs. The
 * server re-prices from the catalogue at checkout (M5).
 */

const KEY = "nk_cart_v1";

interface CartApi {
  hydrated: boolean;
  lines: CartLine[];
  count: number;
  qtyOf: (productId: string) => number;
  add: (productId: string, qty?: number) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartApi | null>(null);

function load(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? sanitiseLines(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setLines(load());
    setHydrated(true);
    // Keep multiple tabs in sync.
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setLines(load());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* storage unavailable: cart just won't persist */
    }
  }, [lines, hydrated]);

  const add = useCallback((productId: string, qty = 1) => {
    setLines((prev) => {
      const hit = prev.find((l) => l.productId === productId);
      return hit
        ? prev.map((l) => (l.productId === productId ? { ...l, qty: clampQty(l.qty + qty) } : l))
        : [...prev, { productId, qty: clampQty(qty) }];
    });
  }, []);

  const setQty = useCallback((productId: string, qty: number) => {
    setLines((prev) =>
      qty <= 0
        ? prev.filter((l) => l.productId !== productId)
        : prev.map((l) => (l.productId === productId ? { ...l, qty: clampQty(qty) } : l)),
    );
  }, []);

  const remove = useCallback(
    (productId: string) => setLines((prev) => prev.filter((l) => l.productId !== productId)),
    [],
  );
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<CartApi>(
    () => ({
      hydrated,
      lines,
      count: lines.reduce((n, l) => n + l.qty, 0),
      qtyOf: (id) => lines.find((l) => l.productId === id)?.qty ?? 0,
      add,
      setQty,
      remove,
      clear,
    }),
    [hydrated, lines, add, setQty, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}

export { MAX_LINE_QTY };
