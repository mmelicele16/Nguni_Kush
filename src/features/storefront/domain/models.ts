export interface BranchOption {
  readonly id: string;
  readonly displayName: string;
}

export interface StorefrontCategory {
  readonly id: string;
  readonly label: string;
}

export interface StorefrontProductImage {
  readonly src: string;
  readonly alt: string;
  readonly disclosure: string;
}

export interface StorefrontProduct {
  readonly id: string;
  readonly name: string;
  readonly categoryId: string;
  readonly categoryLabel: string;
  readonly description: string;
  readonly image: StorefrontProductImage;
}

export interface StorefrontHomeData {
  readonly branches: readonly BranchOption[];
  readonly categories: readonly StorefrontCategory[];
  readonly featuredProducts: readonly StorefrontProduct[];
}

/** A branch-scoped, read-only set of catalogue entries. */
export interface BranchCatalogue {
  readonly branchId: string;
  readonly listings: readonly BranchCatalogueListing[];
}

/** Listing identity only; no availability, price, or commercial state is implied. */
export interface BranchCatalogueListing {
  readonly productId: string;
}
