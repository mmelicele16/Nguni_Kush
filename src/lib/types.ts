export type MembershipStatus =
  | "pending_verification"
  | "active_member"
  | "suspended"
  | "rejected"
  | "expired";

export type ProductVisibility = "public" | "members";

export type ProductCategory =
  | "botanicals"
  | "extracts"
  | "wellness_edibles"
  | "accessories"
  | "herbal_teas";

export type BenefitTag =
  | "sleep"
  | "relax"
  | "pain_relief"
  | "energy"
  | "focus"
  | "appetite"
  | "recovery";

export interface Product {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  longDescription: string;
  inStock: boolean;
  category: ProductCategory;
  benefits: BenefitTag[];
  visibility: ProductVisibility;
  /** ZAR cents. Never render for guests. */
  priceCents: number;
  unitLabel: string;
  potencyLabel?: string;
  dosageLabel?: string;
  ratingAverage: number;
  ratingCount: number;
  /** Tailwind gradient classes used as a placeholder until real photography exists. */
  tone: string;
}

/**
 * What a visitor is allowed to see. Resolved server-side.
 *  guest      – not signed in
 *  pending    – signed in, awaiting ID verification
 *  member     – verified, full access
 *  restricted – signed in but rejected / suspended / expired
 */
export type AccessLevel = "guest" | "pending" | "member" | "restricted";

export interface Session {
  access: AccessLevel;
  displayName?: string;
  status?: MembershipStatus;
  /** Member's registered delivery city (a CityValue) — used to prefill the cart. */
  deliveryCity?: string;
  deliverySuburb?: string;
}

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  botanicals: "Botanicals",
  extracts: "Extracts",
  wellness_edibles: "Wellness Edibles",
  accessories: "Accessories",
  herbal_teas: "Herbal Teas",
};

export const BENEFIT_LABELS: Record<BenefitTag, string> = {
  sleep: "Sleep",
  relax: "Relax",
  pain_relief: "Pain Relief",
  energy: "Energy",
  focus: "Focus",
  appetite: "Appetite",
  recovery: "Recovery",
};
