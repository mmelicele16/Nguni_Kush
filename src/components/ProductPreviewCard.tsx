import Link from "next/link";
import type { Product, Session } from "@/lib/types";
import { BENEFIT_LABELS, CATEGORY_LABELS } from "@/lib/types";
import { formatZar } from "@/lib/money";

/**
 * Public-shelf card. Price is only rendered when the SERVER-resolved session
 * is a member — guests never receive the number in the HTML.
 */
export default function ProductPreviewCard({
  product,
  session,
}: {
  product: Product;
  session: Session;
}) {
  const canSeePrice = session.access === "member";

  return (
    <article className="group overflow-hidden rounded-2xl border border-white/10 bg-forest-900 transition hover:border-gold-500/40">
      <div
        className={`relative aspect-[4/3] bg-gradient-to-br ${product.tone}`}
        role="img"
        aria-label={`${product.name} product image placeholder`}
      >
        <span className="absolute left-3 top-3 rounded-full bg-forest-950/70 px-3 py-1 text-xs text-bone-100 backdrop-blur">
          {CATEGORY_LABELS[product.category]}
        </span>
      </div>

      <div className="space-y-3 p-5">
        <div>
          <h3 className="font-display text-xl text-bone-100">{product.name}</h3>
          <p className="mt-1 text-sm text-bone-300">{product.shortDescription}</p>
        </div>

        {product.benefits.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Traditional uses">
            {product.benefits.map((b) => (
              <li
                key={b}
                className="rounded-full border border-moss-500/40 px-2.5 py-0.5 text-xs text-moss-300"
              >
                {BENEFIT_LABELS[b]}
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between pt-1 text-sm">
          <span className="text-bone-300" aria-label={`Rated ${product.ratingAverage} out of 5`}>
            <span className="text-gold-500">★</span> {product.ratingAverage.toFixed(1)}{" "}
            <span className="text-bone-300/60">({product.ratingCount})</span>
          </span>

          {canSeePrice ? (
            <span className="font-semibold text-gold-300">{formatZar(product.priceCents)}</span>
          ) : (
            <Link
              href="/join"
              className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/40 px-3 py-1 text-xs text-gold-300 transition hover:bg-gold-500 hover:text-forest-950"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M7 10V8a5 5 0 0 1 10 0v2m-11 0h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              Members see price
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
