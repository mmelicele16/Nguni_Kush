"use client";

import { useMemo, useState } from "react";
import type { BenefitTag, Product, ProductCategory } from "@/lib/types";
import { BENEFIT_LABELS, CATEGORY_LABELS } from "@/lib/types";
import MemberProductCard from "./MemberProductCard";
import QuickViewDialog from "./QuickViewDialog";

type Sort = "featured" | "price_asc" | "price_desc" | "rating";

const SORTS: { value: Sort; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
];

const chip = (on: boolean) =>
  `whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition ${
    on
      ? "border-gold-500 bg-gold-500 text-forest-950"
      : "border-white/15 text-bone-300 hover:border-gold-500/50 hover:text-gold-300"
  }`;

export default function MemberCatalogue({ products }: { products: Product[] }) {
  const [category, setCategory] = useState<ProductCategory | "all">("all");
  const [benefits, setBenefits] = useState<BenefitTag[]>([]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("featured");
  const [quick, setQuick] = useState<Product | null>(null);

  // Only offer filters that actually exist in the data.
  const categories = useMemo(
    () => [...new Set(products.map((p) => p.category))],
    [products],
  );
  const allBenefits = useMemo(
    () => [...new Set(products.flatMap((p) => p.benefits))],
    [products],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter(
      (p) =>
        (category === "all" || p.category === category) &&
        // Effect filter is "any of": picking Sleep + Relax shows items tagged with either.
        (benefits.length === 0 || p.benefits.some((b) => benefits.includes(b))) &&
        (q === "" ||
          p.name.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q)),
    );
    const sorted = [...list];
    if (sort === "price_asc") sorted.sort((a, b) => a.priceCents - b.priceCents);
    if (sort === "price_desc") sorted.sort((a, b) => b.priceCents - a.priceCents);
    if (sort === "rating") sorted.sort((a, b) => b.ratingAverage - a.ratingAverage || b.ratingCount - a.ratingCount);
    return sorted;
  }, [products, category, benefits, query, sort]);

  const filtersActive = category !== "all" || benefits.length > 0 || query !== "";
  const toggleBenefit = (b: BenefitTag) =>
    setBenefits((prev) => (prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]));

  return (
    <div>
      <div className="space-y-5 rounded-2xl border border-white/10 bg-forest-900 p-5">
        <div>
          <p className="mb-2 text-xs uppercase tracking-widest text-bone-300/60" id="cat-label">Category</p>
          <div role="group" aria-labelledby="cat-label" className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={category === "all"} onClick={() => setCategory("all")} className={chip(category === "all")}>
              All
            </button>
            {categories.map((c) => (
              <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={chip(category === c)}>
                {CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs uppercase tracking-widest text-bone-300/60" id="eff-label">Effect</p>
          <div role="group" aria-labelledby="eff-label" className="flex flex-wrap gap-2">
            {allBenefits.map((b) => (
              <button key={b} type="button" aria-pressed={benefits.includes(b)} onClick={() => toggleBenefit(b)} className={chip(benefits.includes(b))}>
                {BENEFIT_LABELS[b]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center">
          <label className="flex-1">
            <span className="sr-only">Search the menu</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the menu…"
              className="w-full rounded-full border border-white/15 bg-forest-950 px-4 py-2 text-sm text-bone-100 placeholder:text-bone-300/50"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-bone-300">
            Sort
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="rounded-full border border-white/15 bg-forest-950 px-4 py-2 text-sm text-bone-100"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <p className="text-sm text-bone-300" aria-live="polite">
          {visible.length} {visible.length === 1 ? "product" : "products"}
        </p>
        {filtersActive && (
          <button
            type="button"
            onClick={() => { setCategory("all"); setBenefits([]); setQuery(""); }}
            className="text-sm text-gold-300 underline underline-offset-2"
          >
            Clear filters
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-white/10 bg-forest-900 p-12 text-center">
          <p className="font-display text-2xl text-bone-100">Nothing matches those filters</p>
          <p className="mt-2 text-sm text-bone-300">Try removing an effect or category.</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((p) => (
            <MemberProductCard key={p.id} product={p} onQuickView={setQuick} />
          ))}
        </div>
      )}

      <QuickViewDialog product={quick} onClose={() => setQuick(null)} />
    </div>
  );
}
