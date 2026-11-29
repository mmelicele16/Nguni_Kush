import { expect, test } from "@playwright/test";

test("management intelligence dashboards, attention and reports work across viewports", async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  const suffix = `${testInfo.project.name}-${testInfo.workerIndex}`;
  await page.goto("/head-office");
  await expect(page.getByRole("heading", { name: "Organisation overview" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Management summary" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Configured branches\s+4/ })).toBeVisible();
  await page.screenshot({ path: `test-results/mission10-head-office-${suffix}.png` });

  await page.goto("/head-office/attention");
  await expect(page.getByRole("heading", { name: "Management attention" })).toBeVisible();
  await expect(page.getByText("Branch profile setup incomplete").first()).toBeVisible();
  await page.screenshot({ path: `test-results/mission10-attention-${suffix}.png` });

  await page.goto("/head-office/reports?report=branches");
  await expect(page.getByRole("heading", { name: "Organisation and branch administration" })).toBeVisible();
  await expect.poll(async () => page.locator(".reporting-table tbody tr").count()).toBe(5);
  await page.getByRole("combobox", { name: "Branch" }).selectOption("development-branch-01");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect.poll(async () => page.locator(".reporting-table tbody tr").count()).toBe(1);
  await expect(page.locator(".reporting-table tbody td[data-label='Branch']")).toHaveText("Branch 01 · placeholder");
  await page.screenshot({ path: `test-results/mission10-reporting-${suffix}.png` });

  await page.goto("/branch?branchId=development-branch-01");
  await expect(page.getByRole("heading", { name: "Branch 01 · placeholder" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Branch activity", exact: true })).toBeVisible();
  await page.screenshot({ path: `test-results/mission10-branch-${suffix}.png` });
  if (testInfo.project.name === "mobile-chromium") {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  }
});
