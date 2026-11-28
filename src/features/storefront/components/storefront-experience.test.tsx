// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StorefrontExperience } from "./storefront-experience";
import { DevelopmentStorefrontDataSource } from "../../../data/development/development-storefront-data-source";

afterEach(() => cleanup());

describe("storefront branch and category selection", () => {
  it("updates the preview context when a placeholder branch is chosen", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    const source = new DevelopmentStorefrontDataSource();
    render(<StorefrontExperience data={data} branchCatalogues={await loadBranchCatalogues(source, data)} />);

    fireEvent.click(screen.getByRole("button", { name: "Choose a preview branch" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Choose a branch" })).getByRole("button", { name: /Branch 03 · placeholder/ }));

    const branchPanel = screen.getByRole("region", { name: "Start with a local preview" });
    expect(within(branchPanel).getAllByText("Branch 03 · placeholder")).toHaveLength(2);
    expect(within(branchPanel).getByText(/no branch availability connected/i)).toBeTruthy();
    expect(screen.getByText("No branch listings supplied")).toBeTruthy();
    expect(screen.getByText(/concept images below are separate references/i)).toBeTruthy();
  });

  it("shows a helpful empty state for a demo category without samples", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    render(<StorefrontExperience data={data} branchCatalogues={{}} />);

    fireEvent.click(screen.getByRole("button", { name: "Category D" }));

    expect(screen.getByText("No studies in this category")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Category D" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("opens and closes an illustrative detail dialog without navigating away", async () => {
    const data = await new DevelopmentStorefrontDataSource().getHomeData();
    render(<StorefrontExperience data={data} branchCatalogues={{}} />);

    expect(
      screen.getByRole("button", { name: "View design study Illustrative product 01" }).getAttribute("aria-haspopup"),
    ).toBe("dialog");
    expect(document.querySelectorAll(".product-card img")).toHaveLength(5);

    fireEvent.click(screen.getByRole("button", { name: "Category B" }));

    fireEvent.click(screen.getByRole("button", { name: "View design study Illustrative product 02" }));

    expect(await screen.findByRole("dialog", { name: "Illustrative product 02" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close details" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Category B" }).getAttribute("aria-pressed"))
      .toBe("true");
    expect(screen.queryByRole("button", { name: "View design study Illustrative product 01" })).toBeNull();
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
