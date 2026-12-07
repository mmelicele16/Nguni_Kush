"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_LINE_QTY, useCart } from "@/lib/cart-context";

export default function AddToCartButton({
  productId,
  productName,
  inStock,
  size = "sm",
}: {
  productId: string;
  productName: string;
  inStock: boolean;
  size?: "sm" | "lg";
}) {
  const { add, qtyOf } = useCart();
  const [flash, setFlash] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const inCart = qtyOf(productId);
  const atMax = inCart >= MAX_LINE_QTY;
  const pad = size === "lg" ? "px-8 py-3 text-sm" : "px-4 py-1.5 text-xs";

  if (!inStock) {
    return (
      <button type="button" disabled className={`rounded-full border border-white/15 text-bone-300/60 ${pad}`}>
        Sold out
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={atMax}
      aria-label={`Add ${productName} to cart${inCart ? ` (${inCart} in cart)` : ""}`}
      onClick={() => {
        add(productId, 1);
        setFlash(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setFlash(false), 1400);
      }}
      className={`rounded-full bg-gold-500 font-semibold text-forest-950 transition hover:bg-gold-300 disabled:opacity-50 ${pad}`}
    >
      {flash ? "Added ✓" : atMax ? "Max in cart" : "Add to cart"}
    </button>
  );
}
