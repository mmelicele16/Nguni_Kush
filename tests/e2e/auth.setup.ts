import { test as setup, expect } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";

const authState = ".local/e2e-auth-state.json";

setup("create an ephemeral local E2E administrator session", async ({ page }) => {
  setup.setTimeout(180_000);
  await page.goto("/sign-in");
  const status = await page.request.get("/api/dev/auth/status");
  expect(status.ok()).toBeTruthy();
  const state = await status.json() as { bootstrapRequired: boolean };
  const username = `e2e-${randomUUID().slice(0, 10)}`;
  const password = randomBytes(32).toString("base64url");
  if (state.bootstrapRequired) {
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Display name").fill("Ephemeral E2E administrator");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Create administrator" }).click();
    await expect(page.getByRole("status")).toContainText("Administrator created");
  }
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/head-office/, { timeout: 30_000 });
  // Prime cold App Router segments so route compilation does not consume the
  // user-journey assertion timeout on a fresh local E2E build.
  await page.goto("/branch/staff?branchId=development-branch-01", { timeout: 90_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Assigned staff", { timeout: 30_000 });
  await page.goto("/head-office/branches/development-branch-04", { timeout: 90_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Branch 04 · placeholder", { timeout: 30_000 });
  await page.context().storageState({ path: authState });
});
