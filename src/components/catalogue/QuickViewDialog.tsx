"use client";

import { useEffect, useRef } from "react";
import type { Product } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";
import { formatZar } from "@/lib/money";
import AddToCartButton from "@/components/cart/AddToCartButton";
import ProductTags from "./ProductTags";
import Rating from "./Rating";

/**
 * Uses the native <dialog> element: showModal() gives us a real focus trap,
 * Escape-to-close, inert background and focus return to the opener for free.
 */
export default function QuickViewDialog({
  product,
  onClose,
}: {
  product: Product | null;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (product && !d.open) d.showModal();
    if (!product && d.open) d.close();
    document.body.dataset.modalOpen = product ? "true" : "false";
    return () => {
      document.body.dataset.modalOpen = "false";
    };
  }, [product]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="qv-title"
      onClose={onClose}
      onClick={(e) => {
        // Only the backdrop (the dialog element itself) closes it.
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(42rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl border border-gold-500/30 bg-forest-900 p-0 text-bone-100 shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm"
    >
      {product && (
        <div>
          <div className={`relative aspect-[16/7] bg-gradient-to-br ${product.tone}`}>
            <span className="absolute left-4 top-4 rounded-full bg-forest-950/70 px-3 py-1 text-xs backdrop-blur">
              {CATEGORY_LABELS[product.category]}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quick view"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-forest-950/70 text-lg backdrop-blur hover:bg-forest-950"
            >
              ×
            </button>
          </div>

          <div className="space-y-5 p-6 sm:p-8">
            <div>
              <h2 id="qv-title" className="font-display text-3xl">{product.name}</h2>
              <div className="mt-2">
                <Rating average={product.ratingAverage} count={product.ratingCount} />
              </div>
            </div>

            <ProductTags product={product} />
            <p className="leading-relaxed text-bone-300">{product.longDescription}</p>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
              <p>
                <span className="text-2xl font-semibold text-gold-300">
                  {formatZar(product.priceCents)}
                </span>{" "}
                <span className="text-sm text-bone-300/70">{product.unitLabel}</span>
              </p>
              <p
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  product.inStock
                    ? "bg-moss-500/15 text-moss-300"
                    : "bg-red-400/10 text-red-200"
                }`}
              >
                {product.inStock ? "In stock" : "Sold out"}
              </p>
            </div>
            <AddToCartButton
              productId={product.id}
              productName={product.name}
              inStock={product.inStock}
              size="lg"
            />

            <p className="text-xs leading-relaxed text-bone-300/60">
              For adults 18+. Effects vary between people. Start low and go slow, never drive
              under the influence, and keep out of reach of children. Not medical advice.
            </p>
          </div>
        </div>
      )}
    </dialog>
  );
}
