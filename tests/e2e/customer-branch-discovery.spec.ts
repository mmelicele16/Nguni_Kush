import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const screenshots = resolve(".local/verification/customer-branch-discovery");

test("branch directory opens accurate details and carries branch context into demo merchandise", async ({ page }) => {
  await mkdir(screenshots, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/branches");
  await expect(page.getByRole("heading", { name: "Choose a preview branch" })).toBeVisible();
  await expect(page.locator(".customer-branch-directory > li")).toHaveCount(4);
  await expect(page.locator(".customer-branch-directory h2").first()).toHaveCSS("color", "rgb(41, 43, 35)");
  await expect(page.locator(".customer-branch-directory p").first()).toHaveCSS("color", "rgb(105, 107, 97)");
  await expect(page.getByText("Development placeholder · public location details not supplied.").first()).toBeVisible();
  await page.screenshot({ path: resolve(screenshots, "branch-directory-desktop.png"), fullPage: true });

  const secondBranch = page.locator(".customer-branch-directory > li").nth(1);
  await secondBranch.getByRole("link", { name: "Browse synthetic demo merchandise" }).click();
  await expect(page).toHaveURL(/\/merchandise\?branchId=development-branch-02$/);
  await expect(page.locator(".demo-catalogue__context")).toContainText("Branch context · Branch 02 · placeholder");

  await page.goto("/branches");
  const detailsLink = page.locator(".customer-branch-directory > li").nth(1).locator("a.branch-directory__details");
  await expect(detailsLink).toHaveAttribute("href", "/branches/development-branch-02");
  await detailsLink.click();
  await expect(page).toHaveURL(/\/branches\/development-branch-02$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Branch 02 · placeholder");
  await expect(page.getByRole("link", { name: "Browse synthetic demo merchandise" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Selected preview branch" })).toHaveCSS("background-color", "rgb(231, 233, 222)");
  await expect(page.getByRole("button", { name: "Selected preview branch" })).toHaveCSS("color", "rgb(53, 69, 47)");
  await page.screenshot({ path: resolve(screenshots, "branch-detail-desktop.png"), fullPage: true });
  await page.getByRole("link", { name: "Browse synthetic demo merchandise" }).click();
  await expect(page).toHaveURL(/\/merchandise\?branchId=development-branch-02$/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/branches");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: resolve(screenshots, "branch-directory-mobile.png"), fullPage: true });
});
