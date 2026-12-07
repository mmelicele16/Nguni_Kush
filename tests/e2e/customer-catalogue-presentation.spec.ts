import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const screenshots = resolve(".local/verification/customer-catalogue-presentation");

test("catalogue cards and product detail preserve artwork at desktop and mobile sizes", async ({ page }) => {
  await mkdir(screenshots, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/merchandise");
  await expect(page.getByRole("heading", { name: /Everyday goods/ })).toBeVisible();
  await expect(page.locator(".demo-product-card")).toHaveCount(40);
  await expect(page.locator(".demo-product-card__reference").first()).toContainText("DEMO · NK-DEMO-");
  await expect(page.locator(".demo-product-card__image img").first()).toHaveCSS("object-fit", "contain");
  await page.screenshot({ path: resolve(screenshots, "catalogue-desktop.png") });

  await page.getByRole("link", { name: /Fieldwork Tee/ }).click();
  await expect(page.getByRole("heading", { name: "Fieldwork Tee" })).toBeVisible();
  await expect(page.locator(".demo-detail__image img")).toHaveCSS("object-fit", "contain");
  await expect(page.locator(".demo-detail__asset-note")).toContainText("Internal review: draft");
  await expect(page.locator(".demo-detail .simulation-add")).toHaveCSS("background-color", "rgb(245, 241, 231)");
  await expect(page.locator(".demo-detail .simulation-add select")).toHaveCSS("color", "rgb(39, 41, 32)");
  await expect(page.getByText(/Local synthetic preview · no verified stock or commercial offer/)).toBeVisible();
  await page.screenshot({ path: resolve(screenshots, "item-detail-desktop.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: resolve(screenshots, "item-detail-mobile.png"), fullPage: true });

  await page.goto("/merchandise");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: resolve(screenshots, "catalogue-mobile.png") });
});
