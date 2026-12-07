import { test as setup, expect } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";

const authState = ".local/e2e-auth-state.json";
const systemAdminAuthState = ".local/e2e-system-admin-auth-state.json";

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
  await expect(page).toHaveURL(/admin/, { timeout: 30_000 });
  await page.context().storageState({ path: systemAdminAuthState });

  // The business E2E suite uses a separately scoped head-office identity so
  // the bootstrap administrator is never treated as a business superuser.
  const officeUsername = `e2e-office-${randomUUID().slice(0, 8)}@ngunikush.test`;
  const officePassword = randomBytes(32).toString("base64url");
  const csrf = (await page.context().cookies()).find((cookie) => cookie.name === "nguni_dev_csrf")?.value;
  expect(csrf).toBeTruthy();
  const mutationHeaders = { "Content-Type": "application/json", Origin: new URL(page.url()).origin, "X-CSRF-Token": csrf! };
  const staffResponse = await page.request.post("/api/dev/access/staff", { headers: mutationHeaders, data: { staffIdentifier: `E2E-OFFICE-${randomUUID().slice(0, 8)}`, displayName: "Ephemeral E2E head-office reviewer", email: officeUsername, phone: "", jobTitle: "E2E fixture", status: "active" } });
  expect(staffResponse.status(), await staffResponse.text()).toBe(201);
  const { staff } = await staffResponse.json() as { staff: { id: string } };
  const accountResponse = await page.request.post(`/api/dev/access/staff/${staff.id}/account`, { headers: mutationHeaders, data: { username: officeUsername, password: officePassword } });
  expect(accountResponse.status(), await accountResponse.text()).toBe(201);
  const roleResponse = await page.request.put(`/api/dev/access/staff/${staff.id}/roles`, { headers: mutationHeaders, data: { roleIds: ["head-office-administrator"] } });
  expect(roleResponse.status(), await roleResponse.text()).toBe(200);

  await page.context().clearCookies();
  await page.goto("/sign-in");
  await page.getByLabel("Username").fill(officeUsername);
  await page.getByLabel("Password").fill(officePassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/head-office/, { timeout: 30_000 });
  // Prime cold App Router segments so route compilation does not consume the
  // user-journey assertion timeout on a fresh local E2E build.
  await page.goto("/branch/staff?branchId=development-branch-01", { timeout: 90_000, waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Assigned staff", { timeout: 30_000 });
  await page.goto("/head-office/branches/development-branch-04", { timeout: 90_000, waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Branch 04 · placeholder", { timeout: 30_000 });
  await page.context().storageState({ path: authState });
});
