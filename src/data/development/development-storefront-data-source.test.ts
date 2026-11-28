import { describe, expect, it } from "vitest";
import { DevelopmentStorefrontDataSource } from "./development-storefront-data-source";

describe("development storefront data contract", () => {
  const source = new DevelopmentStorefrontDataSource();

  it("provides four generic placeholder branches", async () => {
    const data = await source.getHomeData();

    expect(data.branches).toHaveLength(4);
    expect(data.branches.map((branch) => branch.displayName)).toEqual([
      "Branch 01 · placeholder",
      "Branch 02 · placeholder",
      "Branch 03 · placeholder",
      "Branch 04 · placeholder",
    ]);
  });

  it("keeps product category references within the category contract", async () => {
    const data = await source.getHomeData();
    const categoryIds = new Set(data.categories.map((category) => category.id));

    expect(data.categories.map((category) => category.label)).toEqual([
      "Category A",
      "Category B",
      "Category C",
      "Category D",
    ]);
    expect(
      data.featuredProducts.every((product) => categoryIds.has(product.categoryId)),
    ).toBe(true);
    expect(data.featuredProducts.every((product) => product.id.startsWith("illustrative-"))).toBe(
      true,
    );
    expect(
      data.featuredProducts.every((product) => product.name.startsWith("Illustrative product")),
    ).toBe(true);
    expect(data.featuredProducts).toHaveLength(5);
    expect(
      data.featuredProducts.every(
        (product) =>
          product.image.src.startsWith("/development-fixtures/") &&
          product.image.disclosure.includes("unverified"),
      ),
    ).toBe(true);
  });

  it("returns a matching illustrative sample and null for an unknown id", async () => {
    const product = await source.getProductById("illustrative-product-02");

    expect(product?.name).toBe("Illustrative product 02");
    await expect(source.getProductById("unlisted-product")).resolves.toBeNull();
  });

  it("returns an empty catalogue scoped to a known placeholder branch", async () => {
    await expect(source.getBranchCatalogue("development-branch-02")).resolves.toEqual({
      branchId: "development-branch-02",
      listings: [],
    });
    await expect(source.getBranchCatalogue("unknown-branch")).resolves.toBeNull();
  });

  it("keeps placeholder branch catalogue results distinct", async () => {
    const [first, second] = await Promise.all([
      source.getBranchCatalogue("development-branch-01"),
      source.getBranchCatalogue("development-branch-02"),
    ]);

    expect(first?.branchId).toBe("development-branch-01");
    expect(second?.branchId).toBe("development-branch-02");
    expect(first).not.toBe(second);
  });
});
