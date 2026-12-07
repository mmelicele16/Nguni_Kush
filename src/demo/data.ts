/**
 * DEMONSTRATION DATA ONLY.
 * Every product here is fictional. Nothing implies availability, legality or
 * regulatory approval. This module is deliberately isolated from `src/data`
 * (the real catalogue) and from any future commercial code.
 */

export type DemoCategory =
  | "flower"
  | "thc_cbd"
  | "edibles"
  | "vapes"
  | "concentrates"
  | "accessories"
  | "wellness";

export interface DemoProduct {
  id: string;
  slug: string;
  name: string;
  category: DemoCategory;
  shortDescription: string;
  longDescription: string;
  /** ZAR cents — illustrative only. */
  priceCents: number;
  unit: string;
  /** Sample label such as a fictional potency, shown as a tag. */
  tag?: string;
  /** Two Tailwind-free hex colours for the generated artwork. */
  colors: [string, string];
}

export const DEMO_CATEGORIES: { id: DemoCategory; label: string }[] = [
  { id: "flower", label: "Cannabis Flower" },
  { id: "thc_cbd", label: "THC & CBD" },
  { id: "edibles", label: "Edibles" },
  { id: "vapes", label: "Vape Products" },
  { id: "concentrates", label: "Concentrates" },
  { id: "accessories", label: "Accessories" },
  { id: "wellness", label: "Wellness" },
];

export const DEMO_CATEGORY_LABEL: Record<DemoCategory, string> = Object.fromEntries(
  DEMO_CATEGORIES.map((c) => [c.id, c.label]),
) as Record<DemoCategory, string>;

export const DEMO_NOTICE = "DEVELOPMENT DEMONSTRATION – NO REAL ORDERS OR PAYMENTS ARE PROCESSED.";

const SAMPLE = "Fictional sample product for presentation only.";

export const DEMO_PRODUCTS: DemoProduct[] = [
  // Flower
  {
    id: "d-f1", slug: "demo-midnight-meadow", name: "Sample Midnight Meadow", category: "flower",
    shortDescription: "Illustrative indoor flower listing with a dusk-toned profile.",
    longDescription: `${SAMPLE} Shows how a flower listing would present aroma notes, grow style and jar size.`,
    priceCents: 21000, unit: "3.5 g jar", tag: "Sample · 20% THC", colors: ["#1f5a3a", "#0b1f14"],
  },
  {
    id: "d-f2", slug: "demo-golden-savanna", name: "Sample Golden Savanna", category: "flower",
    shortDescription: "Placeholder sun-grown listing with citrus-and-hay tasting notes.",
    longDescription: `${SAMPLE} Used to demonstrate tasting-note chips and a larger pack size.`,
    priceCents: 52000, unit: "10 g pack", tag: "Sample · 18% THC", colors: ["#a77e2c", "#3d2f0f"],
  },
  // THC & CBD
  {
    id: "d-t1", slug: "demo-balance-drops", name: "Sample Balance Drops 1:1", category: "thc_cbd",
    shortDescription: "Mock tincture card showing a balanced ratio label.",
    longDescription: `${SAMPLE} Demonstrates ratio labelling and per-dose information on a product page.`,
    priceCents: 64000, unit: "30 ml", tag: "Sample · 1:1 ratio", colors: ["#2d7a6f", "#0e2b27"],
  },
  {
    id: "d-t2", slug: "demo-calm-cbd-oil", name: "Sample Calm CBD Oil", category: "thc_cbd",
    shortDescription: "CBD-only demonstration listing with a dropper bottle.",
    longDescription: `${SAMPLE} Shows a CBD-dominant listing with a dosage guide placeholder.`,
    priceCents: 48500, unit: "30 ml", tag: "Sample · CBD 600 mg", colors: ["#3f8f5a", "#12301f"],
  },
  // Edibles
  {
    id: "d-e1", slug: "demo-berry-gummies", name: "Sample Berry Gummies", category: "edibles",
    shortDescription: "Mock gummy pack to demonstrate per-piece dosage tags.",
    longDescription: `${SAMPLE} Demonstrates how dosage per piece and pack count would be shown.`,
    priceCents: 29000, unit: "10 pieces", tag: "Sample · 5 mg / piece", colors: ["#7a2d5a", "#26101c"],
  },
  {
    id: "d-e2", slug: "demo-rooibos-chocolate", name: "Sample Rooibos Chocolate", category: "edibles",
    shortDescription: "Placeholder dark chocolate bar with a rooibos twist.",
    longDescription: `${SAMPLE} Used to show allergen and storage notes on an edibles detail page.`,
    priceCents: 33000, unit: "40 g bar", tag: "Sample · 10 mg / square", colors: ["#5a3a1f", "#1d1209"],
  },
  // Vapes
  {
    id: "d-v1", slug: "demo-pocket-pen", name: "Sample Pocket Vape Pen", category: "vapes",
    shortDescription: "Illustrative disposable pen listing with a slim profile.",
    longDescription: `${SAMPLE} Demonstrates puff-count and battery information layout.`,
    priceCents: 38000, unit: "0.5 ml", tag: "Sample · 300 puffs", colors: ["#3a5a9a", "#101a30"],
  },
  {
    id: "d-v2", slug: "demo-refill-cartridge", name: "Sample Refill Cartridge", category: "vapes",
    shortDescription: "Mock 510-thread cartridge card for a refill range.",
    longDescription: `${SAMPLE} Shows how compatibility notes would appear on a cartridge.`,
    priceCents: 41500, unit: "1 ml", tag: "Sample · 510 thread", colors: ["#4a4a9a", "#14142e"],
  },
  // Concentrates
  {
    id: "d-c1", slug: "demo-amber-shatter", name: "Sample Amber Shatter", category: "concentrates",
    shortDescription: "Glass-like concentrate card shown with a small-gram format.",
    longDescription: `${SAMPLE} Used to demonstrate small-quantity packaging and storage guidance.`,
    priceCents: 56000, unit: "1 g", tag: "Sample · concentrate", colors: ["#c27a1a", "#3a2208"],
  },
  {
    id: "d-c2", slug: "demo-live-resin", name: "Sample Live Resin", category: "concentrates",
    shortDescription: "Placeholder terpene-forward listing with a jar render.",
    longDescription: `${SAMPLE} Shows a premium-priced item to test how larger prices lay out.`,
    priceCents: 79500, unit: "1 g", tag: "Sample · terpene-rich", colors: ["#8a6a1a", "#2a1f07"],
  },
  // Accessories
  {
    id: "d-a1", slug: "demo-brass-grinder", name: "Sample Brass Grinder", category: "accessories",
    shortDescription: "Four-piece grinder illustration for the accessories shelf.",
    longDescription: `${SAMPLE} Demonstrates a non-consumable product with no age-restricted tags.`,
    priceCents: 29500, unit: "each", colors: ["#b08a3a", "#2e2410"],
  },
  {
    id: "d-a2", slug: "demo-storage-tin", name: "Sample Odour-Seal Tin", category: "accessories",
    shortDescription: "Matte tin with a silicone seal, shown in forest green.",
    longDescription: `${SAMPLE} Used to test rating, quantity and add-to-basket on low-priced items.`,
    priceCents: 14500, unit: "each", colors: ["#2f5f45", "#0d1f16"],
  },
  // Wellness
  {
    id: "d-w1", slug: "demo-evening-tea", name: "Sample Evening Ritual Tea", category: "wellness",
    shortDescription: "Rooibos and lemon balm tea, a wellness-shelf placeholder.",
    longDescription: `${SAMPLE} Shows a non-cannabis wellness product alongside the rest of the range.`,
    priceCents: 8900, unit: "20 tea bags", colors: ["#5f8f5a", "#16301a"],
  },
  {
    id: "d-w2", slug: "demo-soothe-balm", name: "Sample Soothe Balm", category: "wellness",
    shortDescription: "Topical balm tin to demonstrate the wellness category.",
    longDescription: `${SAMPLE} Demonstrates a topical listing with an ingredients placeholder.`,
    priceCents: 32000, unit: "50 ml", tag: "Sample · topical", colors: ["#7f9a5a", "#1d2a12"],
  },
];

export function getDemoProduct(idOrSlug: string): DemoProduct | undefined {
  return DEMO_PRODUCTS.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
}
