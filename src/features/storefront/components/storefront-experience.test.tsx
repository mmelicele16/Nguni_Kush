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
    const source = new DevelopmentStorefrontDataSource();
    const props = { data, branchCatalogues: await loadBranchCatalogues(source, data), ...demoProps };

    const first = render(<StorefrontExperience {...props} />);
    expect(await screen.findAllByText("Branch 02 · placeholder")).not.toHaveLength(0);
    first.unmount();
    render(<StorefrontExperience {...props} />);
    expect(await screen.findAllByText("Branch 02 · placeholder")).not.toHaveLength(0);
  });

  it("ignores a stored branch id that is not in the public branch options", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    window.localStorage.setItem("nguni-kush.preview-branch.v1", "unrecognized-private-id");
    const { container } = render(<StorefrontExperience data={data} branchCatalogues={{}} />);
    expect(await screen.findByRole("button", { name: "Choose a preview branch" })).toBeTruthy();
    expect(container.querySelectorAll(".customer-branch-card")).toHaveLength(4);
  });

  it("updates the preview context when a placeholder branch is chosen", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    const source = new DevelopmentStorefrontDataSource();
    render(<StorefrontExperience data={data} branchCatalogues={await loadBranchCatalogues(source, data)} />);

    fireEvent.click(screen.getByRole("button", { name: "Choose a preview branch" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Choose a branch" })).getByRole("button", { name: /Branch 03 · placeholder/ }));

    expect(screen.getAllByText("Branch 03 · placeholder").length).toBeGreaterThan(0);
    expect(screen.getByText(/No approved public listings are configured/i)).toBeTruthy();
    expect(push).toHaveBeenLastCalledWith("/branches/development-branch-03");
    expect(window.localStorage.getItem("nguni-kush.preview-branch.v1")).toBe("development-branch-03");
  });

  it("shows a helpful empty state for a demo category without samples", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    render(<StorefrontExperience data={data} branchCatalogues={{}} demoCategories={[...demoCategories, { id: "category-d", name: "Category D" }]} demoProducts={demoProducts} />);

    expect(screen.getAllByRole("navigation", { name: "Customer navigation" })[0].querySelectorAll("a")).toHaveLength(4);

    fireEvent.click(screen.getByRole("button", { name: "Category D" }));

    expect(screen.getByText("No demo goods in this view")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Category D" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("links a demonstration item to its full detail route", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    render(<StorefrontExperience data={data} branchCatalogues={{}} {...demoProps} />);
    expect(screen.getByRole("link", { name: /T-shirt/ }).getAttribute("href")).toBe("/merchandise/demo-tee");
    expect(screen.getByText(/Synthetic merchandise · demo only/)).toBeTruthy();
  });

  it("keeps the selected placeholder branch on customer explore links", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    window.localStorage.setItem("nguni-kush.preview-branch.v1", data.branches[1].id);
    render(<StorefrontExperience data={data} branchCatalogues={{}} {...demoProps} />);
    const expected = "/merchandise?branchId=development-branch-02";
    expect(screen.getByRole("link", { name: "Browse demo goods" }).getAttribute("href")).toBe(expected);
    expect(screen.getByRole("link", { name: /Explore all 40 demo items/ }).getAttribute("href")).toBe(expected);
    expect(within(screen.getAllByRole("navigation", { name: "Customer navigation" })[0]).getByRole("link", { name: "Explore" }).getAttribute("href")).toBe(expected);
  });

  it("provides usable mobile app navigation and branch detail destinations", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    render(<StorefrontExperience data={data} branchCatalogues={{}} {...demoProps} />);
    const mobileNavigation = screen.getAllByRole("navigation", { name: "Customer navigation" })[1];
    expect(within(mobileNavigation).getByRole("link", { name: /Home/ }).getAttribute("href")).toBe("/");
    expect(within(mobileNavigation).getByRole("link", { name: /Explore/ }).getAttribute("href")).toBe("/merchandise");
    expect(within(mobileNavigation).getByRole("link", { name: /Branches/ }).getAttribute("href")).toBe("/branches");
    expect(within(mobileNavigation).getByRole("link", { name: /Account/ }).getAttribute("href")).toBe("/account");
  });
});

async function loadBranchCatalogues(
  source: DevelopmentStorefrontDataSource,
  data: Awaited<ReturnType<typeof source.getHomeData>>,
) {
  const entries = await Promise.all(
    data.branches.map(async ({ id }) => [id, await source.getBranchCatalogue(id)] as const),
  );
  return Object.fromEntries(entries);
}
