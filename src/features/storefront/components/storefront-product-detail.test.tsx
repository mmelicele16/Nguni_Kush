// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StorefrontProductDetail } from "./storefront-product-detail";
import { DevelopmentStorefrontDataSource } from "../../../data/development/development-storefront-data-source";

afterEach(() => cleanup());

describe("storefront product detail", () => {
  it("shows illustrative information and states that commerce is unavailable", async () => {
    const product = await new DevelopmentStorefrontDataSource().getProductById(
      "illustrative-product-01",
    );
    if (!product) throw new Error("Expected development fixture product.");

    render(<StorefrontProductDetail product={product} />);

    expect(screen.getByRole("heading", { name: product.name })).toBeTruthy();
    expect(screen.getByRole("img", { name: product.image.alt })).toBeTruthy();
    expect(
      screen.getByText("Client-supplied concept image · details unverified"),
    ).toBeTruthy();
    expect(screen.getByText(/no price, availability, product claims/i)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
