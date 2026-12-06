export interface DemoCatalogueProduct {
  readonly id: string;
  readonly reference: string;
  readonly name: string;
  readonly description: string;
  readonly categoryId: string;
  readonly category: string;
  readonly priceZarCents: number;
  readonly image: string;
  readonly gallery: readonly { readonly src:string; readonly alt:string }[];
  readonly alt: string;
  readonly attributes: Readonly<Record<string, string | boolean>>;
  readonly internalReviewStatus: "draft" | "submitted" | "changes_requested" | "internally_accepted" | "rejected" | "archived";
  readonly branchIds: readonly string[];
  readonly developmentFixture: true;
}
export interface DemoCatalogueCategory { readonly id: string; readonly name: string; }
export interface DemoCatalogueData { readonly categories: readonly DemoCatalogueCategory[]; readonly products: readonly DemoCatalogueProduct[]; }
export interface DemoCatalogueDataSource { list(input?: { branchId?: string; search?: string; categoryId?: string; sort?: "featured" | "name" | "price-asc" | "price-desc" }): DemoCatalogueData; get(id: string, branchId?: string): DemoCatalogueProduct | null; }
