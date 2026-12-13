// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StorefrontExperience } from "./storefront-experience";
import { DevelopmentStorefrontDataSource } from "../../../data/development/development-storefront-data-source";
import type { DemoCatalogueCategory, DemoCatalogueProduct } from "@/features/demo-catalogue/domain/models";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => { cleanup(); window.localStorage.clear(); });

const demoCategories: DemoCatalogueCategory[] = [{ id: "apparel", name: "Apparel" }, { id: "empty", name: "Stationery" }];
const demoProducts: DemoCatalogueProduct[] = [{ id: "demo-tee", reference: "NK-DEMO-101", name: "T-shirt", description: "A synthetic neutral merchandise fixture.", categoryId: "apparel", category: "Apparel", priceZarCents: 20000, regulated: false, image: "/development-fixtures/catalogue/demo-nk-t-shirt.webp", gallery: [], alt: "Synthetic tee illustration", attributes: {}, internalReviewStatus: "draft", branchIds: ["development-branch-01"], developmentFixture: true }];
const demoProps = { demoCategories, demoProducts };

describe("storefront branch and category selection", () => {
  it("restores a valid preview branch from browser storage after a new mount", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    window.localStorage.setItem("nguni-kush.preview-branch.v1", data.branches[1].id);

    const first = render(<StorefrontExperience data={data} {...demoProps} />);
    expect(branchSelect().value).toBe(data.branches[1].id);
    first.unmount();
    render(<StorefrontExperience data={data} {...demoProps} />);
    expect(branchSelect().value).toBe(data.branches[1].id);
  });

  it("ignores a stored branch id that is not in the public branch options", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    window.localStorage.setItem("nguni-kush.preview-branch.v1", "unrecognized-private-id");
    render(<StorefrontExperience data={data} />);
    expect(branchSelect().value).toBe("");
    expect(branchSelect().options).toHaveLength(5);
    expect(screen.queryByRole("link", { name: /^View / })).toBeNull();
  });

  it("records a chosen branch without navigating, then offers a link to it", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    push.mockClear();
    render(<StorefrontExperience data={data} />);

    fireEvent.change(branchSelect(), { target: { value: "development-branch-03" } });

    expect(push).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("nguni-kush.preview-branch.v1")).toBe("development-branch-03");
    expect(screen.getByRole("link", { name: /View Branch 03 · placeholder/ }).getAttribute("href")).toBe("/branches/development-branch-03");

    fireEvent.change(branchSelect(), { target: { value: "" } });
    expect(window.localStorage.getItem("nguni-kush.preview-branch.v1")).toBeNull();
    expect(screen.queryByRole("link", { name: /^View / })).toBeNull();
  });

  it("states that the site and its goods are a demonstration", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    render(<StorefrontExperience data={data} {...demoProps} />);
    expect(screen.getByText(/No real orders, payments or deliveries/)).toBeTruthy();
    expect(screen.getByText("Demonstration items, not real stock.")).toBeTruthy();
    expect(screen.getByText("Reference photo, not a Nguni Kush shop.")).toBeTruthy();
  });

  it("shows a helpful empty state for a demo category without samples", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    render(<StorefrontExperience data={data} demoCategories={[...demoCategories, { id: "category-d", name: "Category D" }]} demoProducts={demoProducts} />);

    expect(screen.getAllByRole("navigation", { name: "Customer navigation" })[0].querySelectorAll("a")).toHaveLength(4);

    fireEvent.click(screen.getByRole("button", { name: "Category D" }));

    expect(screen.getByText("No demo goods in this view")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Category D" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("links a demonstration item to its full detail route", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    render(<StorefrontExperience data={data} {...demoProps} />);
    expect(screen.getByRole("link", { name: /T-shirt/ }).getAttribute("href")).toBe("/merchandise/demo-tee");
  });

  it("keeps the selected placeholder branch on customer explore links", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    window.localStorage.setItem("nguni-kush.preview-branch.v1", data.branches[1].id);
    render(<StorefrontExperience data={data} {...demoProps} />);
    const expected = "/merchandise?branchId=development-branch-02";
    expect(screen.getByRole("link", { name: "All 1 items" }).getAttribute("href")).toBe(expected);
    expect(within(screen.getAllByRole("navigation", { name: "Customer navigation" })[0]).getByRole("link", { name: "Explore" }).getAttribute("href")).toBe(expected);
  });

  it("provides usable mobile app navigation and branch detail destinations", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    render(<StorefrontExperience data={data} {...demoProps} />);
    const mobileNavigation = screen.getAllByRole("navigation", { name: "Customer navigation" })[1];
    expect(within(mobileNavigation).getByRole("link", { name: /Home/ }).getAttribute("href")).toBe("/");
    expect(within(mobileNavigation).getByRole("link", { name: /Explore/ }).getAttribute("href")).toBe("/merchandise");
    expect(within(mobileNavigation).getByRole("link", { name: /Branches/ }).getAttribute("href")).toBe("/branches");
    expect(within(mobileNavigation).getByRole("link", { name: /Account/ }).getAttribute("href")).toBe("/account");
  });
});

function branchSelect() {
  return screen.getByRole("combobox", { name: "Your branch" }) as HTMLSelectElement;
}
