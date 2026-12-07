import { expect, test } from "@playwright/test";

test("customer preview stays separate and local identity navigation reaches authorized workspaces", async ({ page }) => {
  test.setTimeout(240_000);
  const expectWorkspace = async (href: string, heading: string) => {
    await expect(page).toHaveURL((url) => url.pathname === href, { timeout: 30_000 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading, { timeout: 30_000 });
  };
  await page.goto("/");

  await expect(page.getByRole("navigation", { name: "Customer navigation" }).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".dev-switcher")).toHaveCount(0);
  await page.goto("/branch");
  await page.getByText("Local preview", { exact: true }).first().click();
  await page.getByRole("link", { name: "Branch workspace" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Branch 01 · placeholder");
  await expect(page.getByRole("combobox", { name: "Preview branch" })).toHaveValue("development-branch-01");
  await page.locator(".workspace-topbar .dev-switcher summary").click();
  await expect(page.locator(".workspace-topbar .dev-switcher__panel small")).toContainText("permissions are checked on the server");
  await page.locator(".workspace-topbar .dev-switcher summary").click();

  await page.locator("a[href^='/branch/settings']:visible").first().click();
  await expectWorkspace("/branch/settings", "Branch settings");
  await expect(page.locator(".workspace-topbar__context").first()).toHaveText("Branch 01 · placeholder · local development record");

  const branchSections = [
    ["Staff directory", "Assigned staff"],
    ["Internal records", "Internal records"],
    ["Media library", "Media library"],
    ["Activity history", "Activity history"],
    ["Compliance status", "Compliance status"],
  ] as const;
  for (const [linkName, heading] of branchSections) {
    await page.getByRole("link", { name: linkName, exact: true }).click();
    await expectWorkspace(`/branch/${linkName === "Staff directory" ? "staff" : linkName === "Internal records" ? "records" : linkName === "Media library" ? "media" : linkName === "Activity history" ? "activity" : "compliance"}`, heading);
  }

  await page.getByText("Local preview", { exact: true }).first().click();
  await page.getByRole("link", { name: "Head office" }).click();
  await expectWorkspace("/head-office", "Organisation overview");
  await page.getByRole("link", { name: "Open directory" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Branch directory");
  const detailsLink = page.locator(".directory-table").getByRole("link", { name: "Open Branch 02 · placeholder details" });
  await detailsLink.click();
  await expect(page).toHaveURL(/development-branch-02/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Branch 02 · placeholder");
  await expect(page.getByText("Branch details are local development records. Administrative status does not establish real operating status or legal approval.")).toBeVisible();

  const officeSections = [
    ["Organisation settings", "settings", "Organisation settings"],
    ["Roles & permissions", "access", "Roles and permissions"],
    ["Approval workspace", "approvals", "Approval workspace"],
    ["Compliance review", "compliance", "Compliance review"],
    ["Audit history", "audit", "Audit history"],
    ["Reporting", "reports", "Reporting"],
  ] as const;
  for (const [linkName, route, heading] of officeSections) {
    await expect(page.getByRole("link", { name: linkName, exact: true })).toHaveAttribute("href", `/head-office/${route}`);
    await page.goto(`/head-office/${route}`);
    await expect(page).toHaveURL(new RegExp(`/head-office/${route}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
  }
});

test("account shell identifies local development authentication", async ({ page }) => {
  await page.goto("/branch");
  await page.getByRole("button", { name: "Account" }).click();
  const dialog = page.getByRole("dialog", { name: "Local identity controls" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("local-only development identity");
  await page.getByRole("button", { name: "Close account information" }).click();
  await expect(dialog).toBeHidden();
});

test("branch workspace remains usable at 320 CSS pixels", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/branch");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Branch 01 · placeholder");
  const dimensions = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
  await page.screenshot({ path: "test-results/workspace-mobile-320.png" });
});
