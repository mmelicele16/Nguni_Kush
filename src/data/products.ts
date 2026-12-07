import type { Product } from "@/lib/types";

/**
 * Mock catalogue — PLACEHOLDER products and potency figures. Replace with the
 * real, lawful range (and Supabase queries behind these functions) later.
 * Benefit tags are descriptive "effect" labels, not medical claims.
 */
const PRODUCTS: Product[] = [
  // ---------------------------------------------------------------- public
  {
    id: "p-001", slug: "evening-ritual-tea", name: "Evening Ritual Tea",
    shortDescription: "Rooibos, lemon balm and chamomile for slow evenings.",
    longDescription: "A caffeine-free blend of red rooibos, lemon balm and chamomile flowers. Steep for five minutes and take it slowly.",
    inStock: true, category: "herbal_teas", benefits: ["sleep", "relax"], visibility: "public",
    priceCents: 8900, unitLabel: "20 tea bags", ratingAverage: 4.8, ratingCount: 112,
    tone: "from-emerald-900 to-emerald-700",
  },
  {
    id: "p-002", slug: "highveld-focus-blend", name: "Highveld Focus Blend",
    shortDescription: "Green rooibos, peppermint and ginger. Bright and clean.",
    longDescription: "Green rooibos lifted with peppermint and fresh ginger. A clear, crisp cup for the start of the day.",
    inStock: true, category: "herbal_teas", benefits: ["focus", "energy"], visibility: "public",
    priceCents: 9500, unitLabel: "20 tea bags", ratingAverage: 4.6, ratingCount: 74,
    tone: "from-lime-900 to-emerald-800",
  },
  {
    id: "p-003", slug: "ceramic-ritual-set", name: "Hand-Thrown Ritual Set",
    shortDescription: "Stoneware cup and ash tray set, made in the Western Cape.",
    longDescription: "Two hand-thrown stoneware pieces with a matte glaze. Each set is slightly different.",
    inStock: true, category: "accessories", benefits: ["relax"], visibility: "public",
    priceCents: 38000, unitLabel: "set of 2", ratingAverage: 4.9, ratingCount: 38,
    tone: "from-amber-900 to-stone-700",
  },
  {
    id: "p-004", slug: "brass-grinder", name: "Brass Herb Grinder",
    shortDescription: "Four-piece machined brass grinder with pollen catch.",
    longDescription: "Precision-machined brass with sharp teeth, a magnetic lid and a fine-mesh catch chamber.",
    inStock: true, category: "accessories", benefits: [], visibility: "public",
    priceCents: 29500, unitLabel: "each", ratingAverage: 4.7, ratingCount: 91,
    tone: "from-yellow-900 to-amber-700",
  },

  // ------------------------------------------------------- members only
  {
    id: "p-101", slug: "karoo-dusk", name: "Karoo Dusk",
    shortDescription: "Indica-leaning flower with a deep, earthy, sweet-pine profile.",
    longDescription: "Slow-cured, hand-trimmed flower with notes of damp earth, pine and dried fig. Sample listing — replace with your real product data.",
    inStock: true, category: "botanicals", benefits: ["sleep", "relax"], visibility: "members",
    priceCents: 24000, unitLabel: "3.5 g", potencyLabel: "THC 21–24%", ratingAverage: 4.7, ratingCount: 56,
    tone: "from-green-900 to-green-700",
  },
  {
    id: "p-102", slug: "drakensberg-haze", name: "Drakensberg Haze",
    shortDescription: "Sativa-leaning flower. Bright citrus, fresh and lively.",
    longDescription: "Light, uplifting flower with lemon-zest and herbal notes. Sample listing — replace with your real product data.",
    inStock: true, category: "botanicals", benefits: ["energy", "focus"], visibility: "members",
    priceCents: 23000, unitLabel: "3.5 g", potencyLabel: "THC 18–21%", ratingAverage: 4.5, ratingCount: 41,
    tone: "from-lime-900 to-green-700",
  },
  {
    id: "p-103", slug: "zulu-gold-hybrid", name: "Zulu Gold",
    shortDescription: "Balanced hybrid with warm honey and spice.",
    longDescription: "A well-rounded hybrid with a smooth, honeyed finish and a touch of spice. Sample listing.",
    inStock: false, category: "botanicals", benefits: ["pain_relief", "relax"], visibility: "members",
    priceCents: 25500, unitLabel: "3.5 g", potencyLabel: "THC 19–22%", ratingAverage: 4.8, ratingCount: 63,
    tone: "from-yellow-900 to-green-800",
  },
  {
    id: "p-104", slug: "cape-cbd-flower", name: "Cape CBD Flower",
    shortDescription: "CBD-dominant flower with minimal THC. Calm and clear.",
    longDescription: "High-CBD flower with a soft floral aroma. Sample listing — replace with your real product data.",
    inStock: true, category: "botanicals", benefits: ["relax", "focus"], visibility: "members",
    priceCents: 19000, unitLabel: "3.5 g", potencyLabel: "CBD 12% · THC <1%", ratingAverage: 4.4, ratingCount: 29,
    tone: "from-teal-900 to-emerald-700",
  },
  {
    id: "p-201", slug: "full-spectrum-oil-1-1", name: "Full-Spectrum Oil 1:1",
    shortDescription: "Balanced THC:CBD tincture in MCT oil with a graduated dropper.",
    longDescription: "A 1:1 full-spectrum extract in MCT carrier oil. Start low and go slow. Sample listing.",
    inStock: true, category: "extracts", benefits: ["relax", "pain_relief"], visibility: "members",
    priceCents: 64000, unitLabel: "30 ml", dosageLabel: "10 mg THC + 10 mg CBD / 0.5 ml",
    ratingAverage: 4.6, ratingCount: 48, tone: "from-teal-900 to-teal-700",
  },
  {
    id: "p-202", slug: "cbd-isolate-drops-600", name: "CBD Isolate Drops 600",
    shortDescription: "THC-free CBD drops with a clean, neutral taste.",
    longDescription: "Pure CBD isolate in MCT oil, free of THC. Sample listing — replace with your real product data.",
    inStock: true, category: "extracts", benefits: ["sleep", "relax"], visibility: "members",
    priceCents: 48500, unitLabel: "30 ml", dosageLabel: "20 mg CBD / ml",
    ratingAverage: 4.5, ratingCount: 87, tone: "from-emerald-900 to-teal-800",
  },
  {
    id: "p-301", slug: "honey-rooibos-gummies", name: "Honey-Rooibos Gummies",
    shortDescription: "Soft gummies sweetened with local honey and rooibos.",
    longDescription: "Consistently dosed gummies. Effects can take up to two hours; don't take more while waiting. Keep away from children. Sample listing.",
    inStock: true, category: "wellness_edibles", benefits: ["sleep", "relax"], visibility: "members",
    priceCents: 29000, unitLabel: "10 pieces", dosageLabel: "5 mg THC / piece",
    ratingAverage: 4.8, ratingCount: 134, tone: "from-amber-900 to-orange-800",
  },
  {
    id: "p-302", slug: "dark-chocolate-squares", name: "Dark Chocolate Squares",
    shortDescription: "70% dark chocolate, scored into ten even squares.",
    longDescription: "Single-origin dark chocolate scored for easy dosing. Effects can take up to two hours. Sample listing.",
    inStock: true, category: "wellness_edibles", benefits: ["relax", "recovery"], visibility: "members",
    priceCents: 33000, unitLabel: "10 squares", dosageLabel: "10 mg THC / square",
    ratingAverage: 4.7, ratingCount: 92, tone: "from-stone-900 to-amber-900",
  },
  {
    id: "p-303", slug: "ginger-lift-chews", name: "Ginger Lift Chews",
    shortDescription: "Low-dose ginger and citrus chews for daytime.",
    longDescription: "A micro-dose chew with ginger and lemon. Sample listing — replace with your real product data.",
    inStock: true, category: "wellness_edibles", benefits: ["energy", "focus"], visibility: "members",
    priceCents: 26000, unitLabel: "20 chews", dosageLabel: "2.5 mg THC / chew",
    ratingAverage: 4.3, ratingCount: 36, tone: "from-orange-900 to-yellow-800",
  },
  {
    id: "p-401", slug: "odour-seal-tin", name: "Odour-Seal Storage Tin",
    shortDescription: "Matte tin with a silicone seal. Keeps things fresh and private.",
    longDescription: "Child-resistant lid, food-grade silicone seal, and a humidity-pack slot.",
    inStock: true, category: "accessories", benefits: [], visibility: "members",
    priceCents: 14500, unitLabel: "each", ratingAverage: 4.6, ratingCount: 52,
    tone: "from-emerald-950 to-green-800",
  },
  {
    id: "p-501", slug: "deep-recovery-tea", name: "Deep Recovery Tea",
    shortDescription: "Turmeric, ginger and black pepper. Warming and grounding.",
    longDescription: "A warming, caffeine-free blend of turmeric, ginger and black pepper. Sample listing.",
    inStock: true, category: "herbal_teas", benefits: ["recovery", "pain_relief"], visibility: "members",
    priceCents: 9900, unitLabel: "20 tea bags", ratingAverage: 4.4, ratingCount: 27,
    tone: "from-orange-900 to-amber-800",
  },
];

/** Products a visitor may see without signing in. */
export async function getPublicProducts(): Promise<Product[]> {
  return PRODUCTS.filter((p) => p.visibility === "public");
}

/**
 * Full catalogue. Caller MUST have verified `access === "member"` first.
 * (Supabase RLS enforces the same rule at the database once wired.)
 */
export async function getMemberProducts(): Promise<Product[]> {
  return PRODUCTS;
}
