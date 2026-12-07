import { expect, test } from "@playwright/test";

test("selected placeholder branch is reflected in the storefront", async ({ page }) => {
  await page.goto("/");
  const project = test.info().project.name;
  await page.screenshot({ path: test.info().outputPath(`customer-home-desktop-${project}.png`), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: test.info().outputPath(`customer-home-mobile-${project}.png`), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });

  const branchPicker = page.getByRole("button", { name: "Choose a preview branch" });
  await expect(page.getByRole("heading", { name: "One digital home. Four local shops." })).toBeVisible();
  await expect(page.locator(".customer-branch-card")).toHaveCount(4);
  await expect(page.locator(".customer-branch-select-card")).toHaveCount(0);
  await branchPicker.click();
  const branchSheet = page.getByRole("dialog", { name: "Choose a branch" });
  await expect(branchSheet).toBeVisible();
  await branchSheet.getByRole("button", { name: /Branch 03 · placeholder/ }).click();
  await expect(page).toHaveURL(/\/branches\/development-branch-03$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Branch 03 · placeholder");
  await expect(page.locator(".branch-information-panel")).toContainText("No public listings configured");
  await page.reload();
  await expect(page.getByRole("button", { name: "Selected preview branch" })).toHaveAttribute("aria-pressed", "true");
});
