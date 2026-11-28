import { expect, test } from "@playwright/test";

test("selected placeholder branch is reflected in the storefront", async ({ page }) => {
  await page.goto("/");

  const branchPicker = page.getByRole("button", { name: "Choose a preview branch" });
  const branchPanel = page.locator(".customer-branch-section");
  const cataloguePanel = page.locator(".branch-catalogue");

  await expect(branchPanel).toContainText("Choose a branch to see its preview");
  await branchPicker.click();
  const branchSheet = page.getByRole("dialog", { name: "Choose a branch" });
  await expect(branchSheet).toBeVisible();
  await branchSheet.getByRole("button", { name: /Branch 03 · placeholder/ }).click();
  await expect(page.getByRole("button", { name: /Branch 03 · placeholder/ }).first()).toBeVisible();
  await expect(cataloguePanel.getByRole("heading", { level: 3 })).toHaveText(
    "Branch 03 · placeholder",
  );
  await expect(cataloguePanel.getByRole("heading", { name: "No branch listings supplied" }))
    .toBeVisible();
  await expect(cataloguePanel).toContainText("concept images below are separate references");
});
