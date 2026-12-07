"use client";

import { useMemo, useState } from "react";
import { DEMO_CATEGORIES, DEMO_PRODUCTS, type DemoCategory } from "../data";
import DemoProductCard from "./DemoProductCard";

export default function Catalogue() {
  const [active, setActive] = useState<DemoCategory | "all">("all");
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DEMO_PRODUCTS.filter(
      (p) =>
        (active === "all" || p.category === active) &&
        (q === "" || p.name.toLowerCase().includes(q) || p.shortDescription.toLowerCase().includes(q)),
    );
  }, [active, query]);

  const chip = (isActive: boolean) =>
    `whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition ${
      isActive
        ? "border-gold-500 bg-gold-500 text-forest-950"
        : "border-white/15 text-bone-300 hover:border-gold-500/50 hover:text-gold-300"
    }`;

  return (
    <div>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div
          role="tablist"
          aria-label="Categories"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
        >
          <button role="tab" aria-selected={active === "all"} onClick={() => setActive("all")} className={chip(active === "all")}>
            All
          </button>
          {DEMO_CATEGORIES.map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={active === c.id}
              onClick={() => setActive(c.id)}
              className={chip(active === c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <label className="block">
          <span className="sr-only">Search demo products</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search demo products…"
            className="w-full rounded-full border border-white/15 bg-forest-900 px-4 py-2 text-sm text-bone-100 placeholder:text-bone-300/50 md:w-64"
          />
        </label>
      </div>

      <p className="mt-6 text-sm text-bone-300" aria-live="polite">
        {visible.length} demonstration {visible.length === 1 ? "product" : "products"}
      </p>

      {visible.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-white/10 bg-forest-900 p-10 text-center text-bone-300">
          No demo products match. Try another category or search.
        </p>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((p) => (
            <DemoProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
