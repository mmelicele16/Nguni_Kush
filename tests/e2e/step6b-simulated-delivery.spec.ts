import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
import { createInternalReviewer, openReviewerSession, secureMutationHeaders } from "./helpers";

// Step 6b: simulated delivery for paid test orders. No courier, address, dispatch,
// stock movement or fulfilment exists; statuses are advanced by head office to demonstrate the journey.
test("customer places a simulated order and follows a pretend delivery that head office advances", async ({ page, browser, baseURL }, testInfo) => {
  test.setTimeout(150_000);
  const output = resolve(".local/verification/step6b");
  await mkdir(output, { recursive: true });
  await page.goto("/head-office");
  const suffix = randomUUID().slice(0, 8);
  const username = `delivery-${suffix}@ngunikush.test`;
  const password = `${randomBytes(24).toString("base64url")}aA1!`;
  const headers = { ...(await secureMutationHeaders(page)), "content-type": "application/json" };
  const staffResponse = await page.request.post("/api/dev/access/staff", { headers, data: { staffIdentifier: `DLV-${suffix.toUpperCase()}`, displayName: "Synthetic delivery tester", email: "", phone: "", jobTitle: "Local simulation account", status: "active" } });
  expect(staffResponse.status(), await staffResponse.text()).toBe(201);
  const staff = (await staffResponse.json() as { staff: { id: string } }).staff;
  expect((await page.request.post(`/api/dev/access/staff/${staff.id}/account`, { headers, data: { username, password } })).status()).toBe(201);
  expect((await page.request.put(`/api/dev/access/staff/${staff.id}/roles`, { headers, data: { roleIds: ["customer-preview"] } })).status()).toBe(200);

  const context = await browser.newContext();
  const customer = await context.newPage();
  await customer.goto("/sign-in");
  await customer.getByLabel("Username").fill(username);
  await customer.getByLabel("Password").fill(password);
  await customer.getByRole("button", { name: "Sign in" }).click();
  await customer.waitForURL(/\/$/, { timeout: 20_000 });

  await customer.goto("/merchandise/demo-nk-cap?branchId=development-branch-04");
  const added = customer.waitForResponse((response) => response.request().method() === "PUT" && new URL(response.url()).pathname === "/api/dev/simulation/basket", { timeout: 30_000 });
  await customer.getByLabel("Simulation branch").selectOption("development-branch-04");
  await customer.getByRole("button", { name: "Add to test basket" }).click();
  expect((await added).status()).toBe(200);

  await customer.goto("/checkout?branchId=development-branch-04");
  await expect(customer.getByRole("heading", { name: "Simulated checkout" })).toBeVisible();
  await expect(customer.getByRole("radio", { name: /Courier delivery/ })).toBeChecked();
  await customer.getByLabel("Test name").fill("Delivery automation");
  await customer.getByLabel("Test email").fill("delivery-automation@example.test");
  await customer.screenshot({ path: resolve(output, `${testInfo.project.name}-checkout-delivery.png`), fullPage: true });
  await customer.getByRole("button", { name: "Simulate successful outcome" }).click();

  const timeline = customer.getByRole("region", { name: "Simulated delivery progress" });
  await expect(timeline).toBeVisible({ timeout: 20_000 });
  await expect(timeline.getByText("Status: Preparing")).toBeVisible();
  const orderId = customer.url().split("/").at(-1)!;
  await customer.screenshot({ path: resolve(output, `${testInfo.project.name}-delivery-preparing.png`), fullPage: true });

  // Customers cannot reach delivery management.
  expect((await customer.request.get("/api/dev/management/simulation/deliveries")).status()).toBe(403);

  const reviewerCredentials = await createInternalReviewer(page, `delivery-${suffix}`);
  const { context: reviewerContext, page: reviewer } = await openReviewerSession(browser, baseURL!, reviewerCredentials);
  await reviewer.goto("/head-office/simulation-deliveries");
  await expect(reviewer.getByRole("heading", { name: "Simulated deliveries" })).toBeVisible();
  const orders = await (await customer.request.get("/api/dev/simulation/orders")).json() as { orders: Array<{ id: string; reference: string }> };
  const reference = orders.orders.find((item) => item.id === orderId)!.reference;
  const card = reviewer.getByRole("listitem").filter({ hasText: reference });
  await expect(card).toBeVisible();
  await reviewer.screenshot({ path: resolve(output, `${testInfo.project.name}-delivery-queue.png`), fullPage: true });

  for (const [button, status] of [["Mark dispatched", "Dispatched"], ["Mark out for delivery", "Out for delivery"], ["Mark delivery attempt failed", "Delivery attempt failed"], ["Mark out for delivery", "Out for delivery"], ["Mark delivered", "Delivered"]] as const) {
    await card.getByRole("button", { name: button }).click();
    await expect(reviewer.getByRole("status").filter({ hasText: `${reference} moved to "${status}"` })).toBeVisible({ timeout: 30_000 });
  }
  await expect(card.getByRole("button")).toHaveCount(0);

  await customer.reload();
  await expect(timeline.getByText("Status: Delivered")).toBeVisible({ timeout: 15_000 });
  await timeline.getByText("History", { exact: true }).click();
  await expect(timeline.getByText(/Delivery attempt failed · /)).toBeVisible();
  await expect(customer.getByText("No funds moved. Nothing is shipped: any delivery shown is a simulation.")).toBeVisible();
  await customer.screenshot({ path: resolve(output, `${testInfo.project.name}-delivery-delivered.png`), fullPage: true });

  await reviewerContext.close();
  await context.close();
});
