import { describe, expect, it } from "vitest";
import { MAX_LINE_QTY, clampQty, priceLines, sanitiseLines } from "../cart";
import type { Product } from "../types";

const base: Omit<Product, "id" | "slug" | "name" | "priceCents" | "inStock"> = {
  shortDescription: "",
  longDescription: "",
  category: "herbal_teas",
  benefits: [],
  visibility: "members",
  unitLabel: "each",
  ratingAverage: 4,
  ratingCount: 1,
  tone: "",
};
const mk = (id: string, priceCents: number, inStock = true): Product => ({
  ...base, id, slug: id, name: id, priceCents, inStock,
});

const catalogue = [mk("a", 10_000), mk("b", 2_550), mk("sold", 5_000, false)];

describe("priceLines", () => {
  it("prices lines from the catalogue, never from the cart", () => {
    const cart = priceLines([{ productId: "a", qty: 2 }, { productId: "b", qty: 3 }], catalogue);
    expect(cart.subtotalCents).toBe(2 * 10_000 + 3 * 2_550);
    expect(cart.itemCount).toBe(5);
    expect(cart.unavailable).toHaveLength(0);
  });
  it("excludes sold-out and unknown products from totals and reports them", () => {
    const cart = priceLines(
      [{ productId: "a", qty: 1 }, { productId: "sold", qty: 2 }, { productId: "ghost", qty: 1 }],
      catalogue,
    );
    expect(cart.subtotalCents).toBe(10_000);
    expect(cart.unavailable.map((u) => u.line.productId)).toEqual(["sold", "ghost"]);
  });
  it("clamps absurd quantities", () => {
    const cart = priceLines([{ productId: "a", qty: 9_999 }], catalogue);
    expect(cart.items[0]?.qty).toBe(MAX_LINE_QTY);
    expect(cart.subtotalCents).toBe(MAX_LINE_QTY * 10_000);
  });
  it("handles an empty cart", () => {
    expect(priceLines([], catalogue)).toMatchObject({ subtotalCents: 0, itemCount: 0 });
  });
});

describe("clampQty", () => {
  it.each([
    [0, 1], [-5, 1], [1, 1], [3.9, 3], [MAX_LINE_QTY + 1, MAX_LINE_QTY], [NaN, 1], [Infinity, 1],
  ])("clampQty(%s) = %s", (input, expected) => {
    expect(clampQty(input)).toBe(expected);
  });
});

describe("sanitiseLines (untrusted localStorage input)", () => {
  it("returns [] for non-arrays", () => {
    expect(sanitiseLines(null)).toEqual([]);
    expect(sanitiseLines("nope")).toEqual([]);
    expect(sanitiseLines({ productId: "a", qty: 1 })).toEqual([]);
  });
  it("drops malformed entries and keeps good ones", () => {
    expect(
      sanitiseLines([
        { productId: "a", qty: 2 },
        { productId: 7, qty: 1 },
        { productId: "b" },
        { productId: "c", qty: "3" },
        null,
        "x",
        { productId: "", qty: 1 },
      ]),
    ).toEqual([{ productId: "a", qty: 2 }]);
  });
  it("drops zero, negative and fractional-below-one quantities instead of repairing them", () => {
    expect(
      sanitiseLines([
        { productId: "a", qty: 0 },
        { productId: "b", qty: -4 },
        { productId: "c", qty: 0.5 },
        { productId: "d", qty: 1 },
      ]),
    ).toEqual([{ productId: "d", qty: 1 }]);
  });
  it("merges duplicates and clamps", () => {
    expect(
      sanitiseLines([{ productId: "a", qty: 6 }, { productId: "a", qty: 7 }]),
    ).toEqual([{ productId: "a", qty: MAX_LINE_QTY }]);
  });
});
