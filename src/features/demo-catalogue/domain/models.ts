export interface DemoCatalogueProduct {
  readonly id: string;
  readonly reference: string;
  readonly name: string;
  readonly description: string;
  readonly categoryId: string;
  readonly category: string;
  /** Price in minor units of the demonstration unit. Legacy field name: for the ngunikush.co.za demonstration catalogue the unit is "coins" (1 coin = 100 units), not rand. No conversion to ZAR is defined. */
  readonly priceZarCents: number;
  readonly image: string;
  readonly gallery: readonly { readonly src:string; readonly alt:string }[];
  readonly alt: string;
  readonly attributes: Readonly<Record<string, string | boolean>>;
  readonly internalReviewStatus: "draft" | "submitted" | "changes_requested" | "internally_accepted" | "rejected" | "archived";
  readonly branchIds: readonly string[];
  /** Cannabis-related item behind the fail-closed regulated gate: display-only, never purchasable. */
  readonly regulated: boolean;
  readonly developmentFixture: true;
}
export interface DemoCatalogueCategory { readonly id: string; readonly name: string; }
export interface DemoCatalogueData { readonly categories: readonly DemoCatalogueCategory[]; readonly products: readonly DemoCatalogueProduct[]; }
export interface DemoCatalogueDataSource { list(input?: { branchId?: string; search?: string; categoryId?: string; sort?: "featured" | "name" | "price-asc" | "price-desc" }): Promise<DemoCatalogueData>; get(id: string, branchId?: string): Promise<DemoCatalogueProduct | null>; }
