import { expect, test } from "@playwright/test";
import { secureMutationHeaders } from "./helpers";

test("organisation and branch edits persist while customer branch labels stay within public fixtures", async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  const workspaceSuffix = testInfo.project.name === "mobile-chromium" ? "mobile" : "desktop";
  const organizationNameValue = `Nguni_Kush ${workspaceSuffix} local preview`;
  await page.goto("/head-office/settings");
  const organizationName = page.getByLabel("Organisation display name");
  await organizationName.fill(organizationNameValue);
  await page.getByRole("button", { name: "Save organisation" }).click();
  await expect(page.getByRole("status")).toContainText("saved to this local development database");
  await page.goto("/head-office");
  await expect(page.getByText(organizationNameValue).first()).toBeVisible();

  await page.goto("/head-office/branches");
  await page.getByRole("searchbox", { name: "Search branches" }).fill("Branch 04");
  await expect(page.getByRole("status")).toContainText("1 of 4");
  await page.getByRole("row").filter({ hasText: "Branch 04" }).getByRole("link").click();
  await expect(page).toHaveURL(/\/head-office\/branches\/development-branch-04$/);
  await expect(page.getByRole("heading", { name: "Branch 04 · placeholder" })).toBeVisible();
  const updatedBranchName = `Branch 04 ${workspaceSuffix} local edit`;
  const branchName = page.getByLabel("Branch name");
  await branchName.fill(updatedBranchName);
  await page.getByLabel("Address", { exact: true }).fill("Example address entered by the developer");
  await page.getByLabel("Monday opening time").fill("09:00");
  await page.getByLabel("Monday closing time").fill("17:00");
  await page.getByRole("button", { name: "Save branch" }).click();
  await expect(page.getByRole("status")).toContainText("does not enable regulated features");

  await page.goto("/branch?branchId=development-branch-04");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(updatedBranchName);
  await page.goto("/");
  const branchOptions = page.getByRole("combobox", { name: "Your branch" }).locator("option");
  // Branch administration has no public-display authorization field, so
  // internal edits must not be projected into the customer directory.
  await expect(branchOptions.filter({ hasText: /Branch 04 · placeholder/ })).toHaveCount(1);
  await expect(branchOptions.filter({ hasText: new RegExp(updatedBranchName) })).toHaveCount(0);
  await expect(page.getByText("Example address entered by the developer")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Your branch" }).selectOption("development-branch-04");
  await page.getByRole("link", { name: /View Branch 04 · placeholder/ }).click();
  await expect(page).toHaveURL(/\/branches\/development-branch-04$/);
  await expect(page.locator(".branch-information-panel")).toContainText("Branch 04 · placeholder");
  await expect(page.locator(".branch-information-panel")).not.toContainText("Example address entered by the developer");

  await page.goto("/head-office/audit");
  await expect(page.getByText("Organisation updated")).toBeVisible();
  await expect(page.getByText("Branch updated · Branch 04")).toBeVisible();
  await expect(page.getByText(/Ephemeral E2E head-office reviewer \(e2e-office-/).first()).toBeVisible();
  await page.goto("/head-office/compliance");
  await expect(page.locator(".compliance-list .status-label--disabled")).toHaveCount(6);
});

test("cancel discards unsaved branch edits and invalid server payloads do not mutate records or audit history", async ({ page }) => {
  await page.goto("/head-office/branches/development-branch-01");
  const name = page.getByLabel("Branch name");
  const originalName = await name.inputValue();
  await name.fill("Unsaved temporary label");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(name).toHaveValue(originalName);
  await page.reload();
  await expect(name).toHaveValue(originalName);

  const branchUrl = "/api/dev/management/branches/development-branch-01";
  const organizationUrl = "/api/dev/management/organization";
  const activityUrl = "/api/dev/management/activity";
  const beforeBranch = await (await page.request.get(branchUrl)).json();
  const beforeOrganization = await (await page.request.get(organizationUrl)).json();
  const beforeEvents = await (await page.request.get(activityUrl)).json() as { events: unknown[] };

  const invalidOrganization = await page.request.put(organizationUrl, {
    headers: await secureMutationHeaders(page),
    data: { displayName: "Must not save", address: "", contactEmail: "", contactPhone: { unexpected: true } },
  });
  expect(invalidOrganization.status()).toBe(400);
  await expect(invalidOrganization.json()).resolves.toMatchObject({ message: "Check the highlighted organisation details." });

  const invalidBranch = await page.request.put(branchUrl, {
    headers: await secureMutationHeaders(page),
    data: {
      displayName: "Must not save",
      address: [],
      contactName: null,
      contactEmail: "",
      contactPhone: false,
      administrativeStatus: "active",
      operatingHours: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => ({ day, closed: false, opensAt: "", closesAt: "" })),
    },
  });
  expect(invalidBranch.status()).toBe(400);
  await expect(invalidBranch.json()).resolves.toMatchObject({ message: "Check the highlighted branch details." });

  await expect(page.request.get(branchUrl).then((response) => response.json())).resolves.toEqual(beforeBranch);
  await expect(page.request.get(organizationUrl).then((response) => response.json())).resolves.toEqual(beforeOrganization);
  const afterEvents = await (await page.request.get(activityUrl)).json() as { events: unknown[] };
  expect(afterEvents.events).toEqual(beforeEvents.events);
});

test("failed save stays visible and keeps the draft available", async ({ page }) => {
  await page.goto("/head-office/settings");
  const name = page.getByLabel("Organisation display name");
  await name.fill("Unsaved organisation draft");
  await page.route("**/api/dev/management/organization", (route) => route.fulfill({
    status: 500,
    contentType: "application/json",
    body: JSON.stringify({ message: "Could not save local organisation settings. Please try again." }),
  }));
  await page.getByRole("button", { name: "Save organisation" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Could not save local organisation settings" })).toBeVisible();
  await expect(name).toHaveValue("Unsaved organisation draft");
  await expect(page.getByRole("button", { name: "Save organisation" })).toBeEnabled();
  await expect(page.getByText("Unsaved changes")).toBeVisible();
});

test("branch forms fit mobile, tablet and desktop widths", async ({ page }) => {
  await page.goto("/branch/settings?branchId=development-branch-03");
  for (const [width, height, filename] of [
    [390, 844, "mobile"],
    [768, 1024, "tablet"],
    [1440, 1000, "desktop"],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(page.getByLabel("Branch name")).toBeVisible();
    const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }));
    expect(dimensions.document, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport);
    await page.screenshot({ path: `test-results/mission06-${filename}.png` });
  }
});
