"use client";

import type { Product } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";
import { formatZar } from "@/lib/money";
import AddToCartButton from "@/components/cart/AddToCartButton";
import ProductTags from "./ProductTags";
import Rating from "./Rating";

export default function MemberProductCard({
  product,
  onQuickView,
}: {
  product: Product;
  onQuickView: (p: Product) => void;
}) {
  return (
    <article
      className={`flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-forest-900 transition hover:border-gold-500/40 ${
        product.inStock ? "" : "opacity-80"
      }`}
    >
      <div className={`relative aspect-[4/3] bg-gradient-to-br ${product.tone}`}>
        <span className="absolute left-3 top-3 rounded-full bg-forest-950/70 px-3 py-1 text-xs text-bone-100 backdrop-blur">
          {CATEGORY_LABELS[product.category]}
        </span>
        {!product.inStock && (
          <span className="absolute right-3 top-3 rounded-full bg-forest-950/80 px-3 py-1 text-xs font-semibold text-gold-300">
            Sold out
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h3 className="font-display text-xl text-bone-100">{product.name}</h3>
          <p className="mt-1 text-sm text-bone-300">{product.shortDescription}</p>
        </div>
        <ProductTags product={product} />
        <div className="mt-auto space-y-3 pt-1">
          <Rating average={product.ratingAverage} count={product.ratingCount} />
          <div className="flex items-center justify-between gap-3">
            <p>
              <span className="font-semibold text-gold-300">{formatZar(product.priceCents)}</span>{" "}
              <span className="text-xs text-bone-300/70">{product.unitLabel}</span>
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onQuickView(product)}
              aria-label={`Quick view: ${product.name}`}
              className="flex-1 rounded-full border border-bone-300/30 px-4 py-1.5 text-xs text-bone-100 transition hover:bg-forest-700"
            >
              Quick view
            </button>
            <div className="flex-1 [&>button]:w-full">
              <AddToCartButton productId={product.id} productName={product.name} inStock={product.inStock} />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
