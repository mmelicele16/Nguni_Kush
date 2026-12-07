import type { Product } from "@/lib/types";
import { BENEFIT_LABELS } from "@/lib/types";

/** Potency / dosage badge plus effect chips. */
export default function ProductTags({ product }: { product: Product }) {
  const strength = product.potencyLabel ?? product.dosageLabel;
  return (
    <div className="flex flex-wrap gap-2">
      {strength && (
        <span className="rounded-full bg-gold-500/15 px-2.5 py-0.5 text-xs font-medium text-gold-300 ring-1 ring-gold-500/40">
          {strength}
        </span>
      )}
      {product.benefits.map((b) => (
        <span
          key={b}
          className="rounded-full border border-moss-500/40 px-2.5 py-0.5 text-xs text-moss-300"
        >
          {BENEFIT_LABELS[b]}
        </span>
      ))}
    </div>
  );
}
