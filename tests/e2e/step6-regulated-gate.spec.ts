import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

// Step 6: the ngunikush.co.za demonstration catalogue. Pre-rolls and edibles are
// cannabis-related and sit behind the fail-closed regulated gate: they are shown
// but cannot be added to a basket. Merch (Cap, T-shirt) stays purchasable in the
// local simulation. Prices are in "coins"; no rand conversion is shown.
const screenshots = resolve(".local", "verification", "step6");

test("the demonstration catalogue shows coin prices and keeps regulated items display-only", async ({ page }) => {
  test.setTimeout(90_000);
  await mkdir(screenshots, { recursive: true });

  await page.goto("/merchandise");
  await expect(page.locator(".demo-product-card")).toHaveCount(9);
  await expect(page.locator(".demo-product-card__price").filter({ hasText: "150 coins" })).toHaveCount(1);
  await expect(page.locator("body")).not.toContainText(/\bR\s?\d/);
  await page.screenshot({ path: resolve(screenshots, "catalogue.png"), fullPage: true });

  // Regulated item: visible, but the Add control is disabled and explained.
  await page.goto("/merchandise/demo-nk-single-pre-roll?branchId=development-branch-01");
  await expect(page.getByRole("heading", { name: "Single pre-roll" })).toBeVisible();
  await expect(page.locator(".demo-detail__price")).toContainText("100 coins");
  await expect(page.getByRole("button", { name: "Not available to add" })).toBeDisabled();
  await expect(page.getByRole("note")).toContainText("catalogue purchasing is switched off");
  await expect(page.getByRole("button", { name: "Add to test basket" })).toHaveCount(0);
  await page.screenshot({ path: resolve(screenshots, "regulated-item.png"), fullPage: true });

  // Neutral merch: the Add control stays enabled and ungated.
  await page.goto("/merchandise/demo-nk-cap?branchId=development-branch-01");
  await expect(page.getByRole("heading", { name: "Cap" })).toBeVisible();
  const add = page.getByRole("button", { name: "Add to test basket" });
  await expect(add).toBeEnabled();
  await expect(page.getByRole("note")).toHaveCount(0);
  // Adding merch through a real customer session is covered by mission13b4-local-simulation.spec.ts.
  await page.screenshot({ path: resolve(screenshots, "merch-item.png"), fullPage: true });
});
