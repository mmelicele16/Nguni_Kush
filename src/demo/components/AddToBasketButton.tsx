"use client";

import { useEffect, useRef, useState } from "react";
import { useDemoBasket } from "../basket";

export default function AddToBasketButton({
  productId,
  qty = 1,
  className = "",
  size = "sm",
}: {
  productId: string;
  qty?: number;
  className?: string;
  size?: "sm" | "lg";
}) {
  const { add } = useDemoBasket();
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <button
      type="button"
      onClick={() => {
        add(productId, qty);
        setAdded(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setAdded(false), 1400);
      }}
      className={`rounded-full bg-gold-500 font-semibold text-forest-950 transition hover:bg-gold-300 ${
        size === "lg" ? "px-8 py-3 text-sm" : "px-4 py-2 text-xs"
      } ${className}`}
    >
      {added ? "Added ✓" : "Add to basket"}
    </button>
  );
}
