import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
import { createInternalReviewer, openReviewerSession, secureMutationHeaders } from "./helpers";

// Step 5: simulated manual EFT with synthetic proof of payment and head-office review.
// Everything here is a local development simulation: placeholder bank details, a
// synthetic 1×1 PNG as "proof", no money, no order acceptance, no fulfilment.
const SYNTHETIC_PROOF = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("customer places a simulated EFT order, uploads synthetic proof, and head office rejects then verifies it", async ({ page, browser, baseURL }, testInfo) => {
  test.setTimeout(150_000);
  const output = resolve(".local/verification/step5");
  await mkdir(output, { recursive: true });
  await page.goto("/head-office");
  const suffix = randomUUID().slice(0, 8);
  const username = `eft-${suffix}@ngunikush.test`;
  const password = `${randomBytes(24).toString("base64url")}aA1!`;
  const headers = { ...(await secureMutationHeaders(page)), "content-type": "application/json" };
  const staffResponse = await page.request.post("/api/dev/access/staff", { headers, data: { staffIdentifier: `EFT-${suffix.toUpperCase()}`, displayName: "Synthetic EFT tester", email: "", phone: "", jobTitle: "Local simulation account", status: "active" } });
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

  await customer.goto("/merchandise/demo-nk-t-shirt?branchId=development-branch-03");
  const added = customer.waitForResponse((response) => response.request().method() === "PUT" && new URL(response.url()).pathname === "/api/dev/simulation/basket", { timeout: 30_000 });
  await customer.getByLabel("Simulation branch").selectOption("development-branch-03");
  await customer.getByRole("button", { name: "Add to test basket" }).click();
  expect((await added).status()).toBe(200);

  await customer.goto("/checkout?branchId=development-branch-03");
  await expect(customer.getByRole("heading", { name: "Simulated checkout" })).toBeVisible();
  await expect(customer.getByRole("radio", { name: /Card/ })).toBeDisabled();
  await customer.getByLabel("Test name").fill("EFT automation");
  await customer.getByLabel("Test email").fill("eft-automation@example.test");
  await customer.getByRole("radio", { name: /Manual EFT/ }).check();
  await customer.screenshot({ path: resolve(output, `${testInfo.project.name}-checkout-eft.png`), fullPage: true });
  await customer.getByRole("button", { name: "Place simulated EFT order" }).click();

  await expect(customer.getByRole("heading", { name: "Manual EFT (simulation)" })).toBeVisible({ timeout: 20_000 });
  await expect(customer.getByText("NOT-A-REAL-ACCOUNT")).toBeVisible();
  await expect(customer.getByText("Awaiting proof of payment")).toBeVisible();
  const orderId = customer.url().split("/").at(-1)!;
  await customer.screenshot({ path: resolve(output, `${testInfo.project.name}-eft-instructions.png`), fullPage: true });

  // A disguised file is rejected by byte inspection, not by its name.
  await customer.getByLabel(/Synthetic proof of payment/).setInputFiles({ name: "proof.png", mimeType: "image/png", buffer: Buffer.from("not really an image") });
  await customer.getByRole("button", { name: "Upload proof" }).click();
  await expect(customer.getByText("Upload a PDF, JPEG, PNG or WebP file.")).toBeVisible();

  await customer.getByLabel(/Synthetic proof of payment/).setInputFiles({ name: "synthetic-proof.png", mimeType: "image/png", buffer: SYNTHETIC_PROOF });
  await customer.getByRole("button", { name: "Upload proof" }).click();
  await expect(customer.getByText("Proof submitted · awaiting review")).toBeVisible({ timeout: 15_000 });

  // Customers cannot reach the review APIs.
  expect((await customer.request.get("/api/dev/management/simulation/payments")).status()).toBe(403);

  const reviewerCredentials = await createInternalReviewer(page, `eft-${suffix}`);
  const { context: reviewerContext, page: reviewer } = await openReviewerSession(browser, baseURL!, reviewerCredentials);
  await reviewer.goto("/head-office/simulation-payments");
  await expect(reviewer.getByRole("heading", { name: "Simulated payment review" })).toBeVisible();
  const order = await (await customer.request.get("/api/dev/simulation/orders")).json() as { orders: Array<{ id: string; reference: string }> };
  const reference = order.orders.find((item) => item.id === orderId)!.reference;
  const card = reviewer.getByRole("listitem").filter({ hasText: reference });
  await expect(card).toBeVisible();
  await expect(card.getByRole("link", { name: /View proof/ })).toBeVisible();
  await reviewer.screenshot({ path: resolve(output, `${testInfo.project.name}-review-queue.png`), fullPage: true });

  await card.getByRole("button", { name: "Reject" }).click();
  await expect(reviewer.getByRole("status").filter({ hasText: "Add a reason" })).toBeVisible();
  await card.getByLabel(`Rejection reason for ${reference}`).fill("Reference on the proof does not match");
  await card.getByRole("button", { name: "Reject" }).click();
  await expect(reviewer.getByRole("status").filter({ hasText: `${reference} marked rejected` })).toBeVisible({ timeout: 30_000 });

  await customer.reload();
  await expect(customer.getByText("Proof rejected · upload again")).toBeVisible();
  await expect(customer.getByText("Reviewer note: Reference on the proof does not match")).toBeVisible();
  await customer.getByLabel(/Synthetic proof of payment/).setInputFiles({ name: "synthetic-proof-2.png", mimeType: "image/png", buffer: SYNTHETIC_PROOF });
  await customer.getByRole("button", { name: "Upload new proof" }).click();
  await expect(customer.getByText("Proof submitted · awaiting review")).toBeVisible({ timeout: 15_000 });

  await reviewer.reload();
  const resubmitted = reviewer.getByRole("listitem").filter({ hasText: reference });
  await resubmitted.getByRole("button", { name: "Mark verified" }).click();
  await expect(reviewer.getByRole("status").filter({ hasText: `${reference} marked verified` })).toBeVisible();

  await customer.reload();
  await expect(customer.getByText("Proof verified (simulation)")).toBeVisible();
  await expect(customer.getByText("No funds moved. Nothing is shipped: any delivery shown is a simulation.")).toBeVisible();
  await customer.screenshot({ path: resolve(output, `${testInfo.project.name}-eft-verified.png`), fullPage: true });

  await reviewerContext.close();
  await context.close();
});
