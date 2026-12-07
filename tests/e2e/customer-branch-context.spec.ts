import { expect, test } from "@playwright/test";

test("customer branch selection follows the browse and item detail journey", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Choose a preview branch" }).click();
  await page.getByRole("dialog", { name: "Choose a branch" }).getByRole("button", { name: /Branch 02 · placeholder/ }).click();
  await expect(page).toHaveURL(/\/branches\/development-branch-02$/);

  await page.goto("/");
  // Exercise the narrow pre-hydration race: a link can still hold its
  // server-safe URL after the persisted branch preference is already present.
  await page.getByRole("link", { name: "Browse demo goods" }).evaluate((link) => {
    link.setAttribute("href", "/merchandise");
  });
  await page.getByRole("link", { name: "Browse demo goods" }).click();
  await expect(page).toHaveURL(/\/merchandise\?branchId=development-branch-02$/);
  await expect(page.getByText("Branch context · Branch 02 · placeholder")).toBeVisible();
  await expect(page.getByRole("button", { name: "Change preview branch" })).toContainText("Branch 02 · placeholder");

  await page.getByRole("button", { name: "Change preview branch" }).click();
  await page.getByRole("dialog", { name: "Choose a branch" }).getByRole("button", { name: /Branch 03 · placeholder/ }).click();
  await expect(page).toHaveURL(/\/merchandise\?branchId=development-branch-03$/);
  await expect(page.getByRole("button", { name: "Change preview branch" })).toContainText("Branch 03 · placeholder");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("nguni-kush.preview-branch.v1"))).toBe("development-branch-03");

  await page.getByRole("link", { name: "Fieldwork Tee" }).click();
  await expect(page).toHaveURL(/\/merchandise\/demo-apparel-01\?branchId=development-branch-03$/);
  await expect(page.getByRole("link", { name: "← Collection" })).toHaveAttribute("href", "/merchandise?branchId=development-branch-03");

  await page.getByRole("link", { name: "← Collection" }).click();
  await page.getByRole("button", { name: "Change preview branch" }).click();
  await page.getByRole("dialog", { name: "Choose a branch" }).getByRole("button", { name: /All branch previews/ }).click();
  await expect(page).toHaveURL(/\/merchandise$/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("nguni-kush.preview-branch.v1"))).toBeNull();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Browse demo goods" })).toHaveAttribute("href", "/merchandise");
});
