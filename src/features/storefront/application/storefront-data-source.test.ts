import { describe, expect, it, vi } from "vitest";
import { getStorefrontBranchCatalogue, getStorefrontHome, getStorefrontProduct } from "./storefront-data-source";
import type { StorefrontHomeData } from "../domain/models";

describe("storefront application data boundary", () => {
  it("loads the view data through an injected adapter contract", async () => {
    const viewData: StorefrontHomeData = {
      branches: [],
      categories: [],
      featuredProducts: [],
    };
    const dataSource = {
      getHomeData: vi.fn().mockResolvedValue(viewData),
      getProductById: vi.fn(),
      getBranchCatalogue: vi.fn(),
    };

    await expect(getStorefrontHome(dataSource)).resolves.toBe(viewData);
    expect(dataSource.getHomeData).toHaveBeenCalledOnce();
  });

  it("looks up a product through the injected adapter", async () => {
    const product = {
      id: "sample-id",
      name: "Illustrative sample",
      categoryId: "category-a",
      categoryLabel: "Category A",
      description: "Temporary fixture content.",
      image: {
        src: "/development-fixtures/test-image.webp",
        alt: "Fixture image for contract testing.",
        disclosure: "Development fixture only",
      },
    };
    const dataSource = {
      getHomeData: vi.fn(),
      getProductById: vi.fn().mockResolvedValue(product),
      getBranchCatalogue: vi.fn(),
    };

    await expect(getStorefrontProduct(dataSource, product.id)).resolves.toBe(product);
    expect(dataSource.getProductById).toHaveBeenCalledWith(product.id);
  });

  it("requests a branch catalogue through the injected adapter", async () => {
    const catalogue = { branchId: "branch-a", listings: [] };
    const dataSource = {
      getHomeData: vi.fn(),
      getProductById: vi.fn(),
      getBranchCatalogue: vi.fn().mockResolvedValue(catalogue),
    };

    await expect(getStorefrontBranchCatalogue(dataSource, "branch-a")).resolves.toBe(catalogue);
    expect(dataSource.getBranchCatalogue).toHaveBeenCalledWith("branch-a");
  });
});
