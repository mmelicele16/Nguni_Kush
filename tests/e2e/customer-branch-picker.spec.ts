import { expect, test } from "@playwright/test";

const branchStorageKey = "nguni-kush.preview-branch.v1";

test("customer branch picker keeps Explore context through reload and can clear it", async ({ page }) => {
  await page.goto("/merchandise");
  const picker = page.getByRole("button", { name: "Choose a preview branch" });
  await picker.click();
  const dialog = page.getByRole("dialog", { name: "Choose a branch" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /Branch 02 · placeholder/ }).click();
  await expect(page).toHaveURL(/\/merchandise\?branchId=development-branch-02$/);
  await expect(page.locator(".demo-catalogue__context").first()).toContainText("Branch context · Branch 02 · placeholder");
  await expect(page.getByRole("button", { name: "Change preview branch" })).toContainText("Branch 02 · placeholder");
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), branchStorageKey)).toBe("development-branch-02");

  await page.reload();
  await expect(page.locator(".demo-catalogue__context").first()).toContainText("Branch context · Branch 02 · placeholder");
  await page.getByRole("button", { name: "Change preview branch" }).click();
  await page.getByRole("dialog", { name: "Choose a branch" }).getByRole("button", { name: /All branch previews/ }).click();
  await expect(page).toHaveURL("/merchandise");
  await expect(page.locator(".demo-catalogue__context")).toContainText("All four branch placeholders");
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), branchStorageKey)).toBeNull();
});

test("item detail can change branch and remain within the filtered collection", async ({ page }) => {
  await page.goto("/merchandise/demo-apparel-01?branchId=development-branch-01");
  await expect(page.getByRole("heading", { level: 1, name: "Fieldwork Tee" })).toBeVisible();
  await page.getByRole("button", { name: "Change preview branch" }).click();
  await page.getByRole("dialog", { name: "Choose a branch" }).getByRole("button", { name: /Branch 02 · placeholder/ }).click();
  await expect(page).toHaveURL("/merchandise?branchId=development-branch-02");
  await expect(page.locator(".demo-catalogue__context").first()).toContainText("Branch context · Branch 02 · placeholder");
});

test("Explore branch picker remains usable without mobile horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/merchandise");
  await page.getByRole("button", { name: "Choose a preview branch" }).click();
  await expect(page.getByRole("dialog", { name: "Choose a branch" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath("customer-branch-picker-mobile.png"), fullPage: true });
});
