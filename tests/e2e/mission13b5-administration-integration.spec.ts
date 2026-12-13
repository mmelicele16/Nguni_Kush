import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { secureMutationHeaders } from "./helpers";

const evidenceDirectory = resolve(".local/verification/mission13b5");

test("head-office navigation reaches each implemented management module", async ({ page }) => {
  test.setTimeout(180_000);
  await mkdir(evidenceDirectory, { recursive: true });
  await page.goto("/head-office");

  const destinations = [
    ["Management attention", "/head-office/attention"],
    ["Branch directory", "/head-office/branches"],
    ["Staff directory", "/head-office/staff"],
    ["Organisation settings", "/head-office/settings"],
    ["Roles & permissions", "/head-office/access"],
    ["Approval workspace", "/head-office/approvals"],
    ["Compliance review", "/head-office/compliance"],
    ["Audit history", "/head-office/audit"],
    ["Reporting", "/head-office/reports"],
    ["Internal content", "/head-office/content"],
    ["Product information", "/head-office/products"],
    ["Inventory preview", "/head-office/inventory"],
    ["Media library", "/head-office/media"],
    ["Visual Studio", "/head-office/visual-studio"],
    ["Hero carousel", "/head-office/hero-carousel"],
    ["Test orders", "/head-office/simulation-orders"],
  ] as const;

  const navigation = page.getByRole("navigation", { name: "Head office sections" });
  for (const [label, href] of destinations) {
    const link = navigation.getByRole("link", { name: label, exact: true });
    await expect(link, `${label} must be discoverable in head-office navigation`).toHaveAttribute("href", href);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href.replaceAll("/", "\\/")}$`), { timeout: 30_000 });
    await expect(page.locator("main#workspace-main h1").first()).toBeVisible();
  }

  await page.goto("/head-office/hero-carousel");
  await expect(page.getByRole("heading", { name: "Hero carousel" })).toBeVisible();
  await expect(page.locator(".hero-carousel-row").first()).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => page.locator(".hero-carousel__visual img").evaluate((image) => (image as HTMLImageElement).naturalWidth), { timeout: 30_000 }).toBeGreaterThan(0);
  await expect.poll(() => page.locator(".hero-carousel-detail-card__image img").evaluate((image) => (image as HTMLImageElement).naturalWidth), { timeout: 30_000 }).toBeGreaterThan(0);
  await page.screenshot({ path: resolve(evidenceDirectory, "head-office-hero-carousel-desktop.png"), fullPage: true });
  await page.goto("/head-office/simulation-orders");
  await expect(page.getByRole("heading", { name: "Test order inspection" })).toBeVisible();
  await page.screenshot({ path: resolve(evidenceDirectory, "head-office-simulation-orders-desktop.png"), fullPage: true });
});

test("system administrator has safe local controls and cannot cross into head-office business data", async ({ browser, page }) => {
  test.setTimeout(90_000);
  await mkdir(evidenceDirectory, { recursive: true });
  const adminContext = await browser.newContext({ storageState: ".local/e2e-system-admin-auth-state.json" });
  const adminPage = await adminContext.newPage();
  await adminPage.goto("/admin");
  await expect(adminPage.getByRole("heading", { name: "Development access console" })).toBeVisible();
  await expect(adminPage.getByRole("heading", { name: "System configuration" })).toBeVisible();
  await expect(adminPage.getByRole("heading", { name: "Development dataset" })).toBeVisible();
  await expect(adminPage.getByRole("heading", { name: "Administration audit history" })).toBeVisible();
  await expect(adminPage.getByText("Disabled", { exact: true }).first()).toBeVisible();
  // The neutral demonstration catalogue holds nine products (this assertion still said 40 from before the catalogue changed).
  await expect(adminPage.locator("dt", { hasText: "Neutral merchandise fixtures" }).locator("xpath=following-sibling::dd")).toHaveText("9");
  const staffResponse = await adminPage.request.get("/api/dev/access/staff");
  expect(staffResponse.status(), await staffResponse.text()).toBe(200);
  expect((await staffResponse.json() as { staff: unknown[] }).staff.length).toBeGreaterThan(0);
  await adminPage.screenshot({ path: resolve(evidenceDirectory, "local-administration-desktop.png"), fullPage: true });
  const seedResponse = adminPage.waitForResponse((response) => response.url().endsWith("/api/dev/admin/dataset/seed") && response.request().method() === "POST", { timeout: 60_000 });
  await adminPage.getByRole("button", { name: "Verify / seed fixtures" }).click();
  const seedResult = await seedResponse;
  expect(seedResult.status(), await seedResult.text()).toBe(200);
  await expect(adminPage.getByRole("status")).toContainText("Existing edits and local test records were preserved", { timeout: 30_000 });
  await adminPage.screenshot({ path: resolve(evidenceDirectory, "local-administration-desktop-after-fixture-check.png"), fullPage: true });
  await adminPage.setViewportSize({ width: 390, height: 844 });
  const mobileWidths = await adminPage.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
  expect(mobileWidths.document).toBeLessThanOrEqual(mobileWidths.viewport);
  await adminPage.screenshot({ path: resolve(evidenceDirectory, "local-administration-mobile.png"), fullPage: true });

  await page.goto("/head-office");
  const forbidden = await page.request.post("/api/dev/admin/dataset/seed", { headers: await secureMutationHeaders(page) });
  expect(forbidden.status()).toBe(403);
  await adminContext.close();
});
