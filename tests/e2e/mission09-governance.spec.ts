import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { deflateSync } from "node:zlib";

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4); checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function syntheticPng(): Buffer {
  const width = 320, height = 200, row = Buffer.alloc(1 + width * 3);
  row[0] = 0;
  for (let x = 0; x < width; x++) { row[1 + x * 3] = 222; row[2 + x * 3] = 220; row[3 + x * 3] = 202; }
  const pixels = Buffer.concat(Array.from({ length: height }, () => row));
  const header = Buffer.alloc(13); header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk("IHDR", header), pngChunk("IDAT", deflateSync(pixels)), pngChunk("IEND", Buffer.alloc(0))]);
}

function syntheticPdf(): Buffer {
  const stream = "BT /F1 18 Tf 72 720 Td (Synthetic local evidence preview) Tj ET\n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const [index, object] of objects.entries()) { offsets.push(Buffer.byteLength(pdf)); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

test("head office can review local governance, private evidence, notices, and history responsively", async ({ page, browser }, testInfo) => {
  test.setTimeout(120_000);
  const suffix = randomUUID().slice(0, 8), title = `Synthetic local governance ${suffix}`;
  const reviewDate = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  await page.goto("/head-office/compliance");
  await expect(page.getByRole("heading", { name: "Compliance review" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Compliance register" })).toBeVisible();
  await page.getByLabel("Category name").fill(`Synthetic test category ${suffix}`);
  await page.getByRole("button", { name: "Add category" }).click();
  await expect(page.getByText("Category saved.", { exact: true })).toBeVisible();

  const reviewerName = `E2E Governance Reviewer ${suffix}`;
  const reviewerUsername = `gov-reviewer-${suffix}`;
  const reviewerPassword = `E2E-review-${suffix}-secure-123`;
  await page.goto("/head-office/staff");
  await page.getByRole("button", { name: "Add staff" }).click();
  await page.getByLabel("Internal staff ID").fill(`GOV-${suffix}`);
  await page.getByLabel("Display name").fill(reviewerName);
  await page.getByLabel("Email").fill("");
  await page.getByLabel("Phone").fill("");
  await page.getByLabel("Job title").fill("Synthetic governance reviewer");
  await page.getByRole("button", { name: "Save staff" }).click();
  await expect(page.getByRole("status")).toContainText("Staff details saved");
  await expect(page.getByText(reviewerName).first()).toBeVisible();
  await expect(page.locator(".staff-detail")).toHaveAttribute("data-staff-id", /.+/);
  const reviewerStaffId = await page.locator(".staff-detail").getAttribute("data-staff-id");
  expect(reviewerStaffId).toBeTruthy();
  await page.getByRole("button", { name: "Provision account" }).click();
  await page.getByLabel("Username").fill(reviewerUsername);
  await page.getByLabel("Initial password").fill(reviewerPassword);
  const accountProvision = page.waitForResponse(response => response.request().method() === "POST" && new URL(response.url()).pathname === `/api/dev/access/staff/${reviewerStaffId}/account`);
  await page.getByRole("button", { name: "Create local account" }).click();
  expect((await accountProvision).status()).toBe(201);
  await page.getByLabel("Head-office reviewer", { exact: true }).check();
  const roleAssignment = page.waitForResponse(response => response.request().method() === "PUT" && new URL(response.url()).pathname === `/api/dev/access/staff/${reviewerStaffId}/roles`);
  await page.getByRole("button", { name: "Save staff" }).click();
  expect((await roleAssignment).status()).toBe(200);

  await page.goto("/head-office/compliance");
  await page.getByRole("button", { name: "New record" }).click();
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByRole("combobox", { name: "Scope" }).last().selectOption("branch");
  await page.getByRole("combobox", { name: "Branch" }).last().selectOption({ label: "Branch 01 · placeholder" });
  await page.getByRole("combobox", { name: "Category" }).selectOption({ label: `Synthetic test category ${suffix}` });
  await page.getByLabel("Review date").fill(reviewDate);
  const save = page.waitForResponse(response => response.request().method() === "POST" && new URL(response.url()).pathname === "/api/dev/governance/compliance/records", { timeout: 20_000 });
  await page.getByRole("button", { name: "Save draft" }).click();
  const saved = await save; expect(saved.status(), await saved.text()).toBe(201);
  const recordId = (await saved.json()).record.id as string;
  await expect(page.getByRole("button", { name: new RegExp(title) })).toBeVisible();
  await page.getByRole("button", { name: new RegExp(title) }).click();

  const upload = async (name: string, mimeType: string, buffer: Buffer) => {
    await page.locator(".governance-upload input[type=file]").setInputFiles({ name, mimeType, buffer });
    const responsePromise = page.waitForResponse(response => response.request().method() === "POST" && new URL(response.url()).pathname.endsWith("/evidence"), { timeout: 20_000 });
    await page.getByRole("button", { name: "Upload private evidence" }).click();
    const response = await responsePromise; expect(response.status(), await response.text()).toBe(201);
  };
  await upload("synthetic-evidence.pdf", "application/pdf", syntheticPdf());
  await upload("synthetic-evidence.png", "image/png", syntheticPng());
  await expect(page.getByText("Internal governance records only.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Accept internally/ })).toHaveCount(0);
  await page.screenshot({ path: `test-results/mission09-record-detail-${testInfo.project.name}.png`, fullPage: true });

  await page.getByRole("button", { name: "Preview", exact: true }).first().click();
  const preview = page.getByRole("dialog", { name: /synthetic-evidence.png/i });
  await expect(preview).toBeVisible();
  await expect(preview.getByText("Version 2")).toBeVisible();
  await expect(preview.locator("img[alt^='Evidence preview']")).toBeVisible();
  await expect(preview.getByRole("link", { name: "Download private file" })).toBeVisible();
  const closePreview = preview.getByRole("button", { name: "Close preview" });
  const downloadPreview = preview.getByRole("link", { name: "Download private file" });
  await expect(closePreview).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(downloadPreview).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(closePreview).toBeFocused();
  await page.screenshot({ path: `test-results/mission09-evidence-preview-${testInfo.project.name}.png`, fullPage: false });
  await page.keyboard.press("Escape");
  await expect(preview).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Preview", exact: true }).first()).toBeFocused();
  await page.getByRole("button", { name: "Preview", exact: true }).nth(1).click();
  const pdfPreview = page.getByTitle("Preview of synthetic-evidence.pdf");
  await expect(pdfPreview).toBeVisible();
  const pdfUrl = await pdfPreview.getAttribute("src");
  expect(pdfUrl).toContain("preview=1");
  const pdfResponse = await page.request.get(pdfUrl!);
  expect(pdfResponse.status()).toBe(200);
  expect(pdfResponse.headers()["content-type"]).toContain("application/pdf");
  expect(pdfResponse.headers()["content-disposition"]).toContain("inline");
  await page.getByRole("button", { name: "Close preview" }).click();

  await page.getByRole("button", { name: /Notifications/ }).click();
  const notifications = page.getByLabel("In-app notifications");
  const reviewReminder = notifications.getByRole("article").filter({ hasText: title });
  await expect(reviewReminder.getByText("Review date approaching")).toBeVisible();
  await expect(reviewReminder.getByText(new RegExp(title))).toBeVisible();
  await page.screenshot({ path: `test-results/mission09-notifications-${testInfo.project.name}.png`, fullPage: false });
  await notifications.getByRole("button", { name: "Mark all read" }).click();
  const allNotifications = notifications.locator(".governance-notification");
  await expect(allNotifications).not.toHaveCount(0);
  await expect.poll(() => allNotifications.evaluateAll(items => items.every(item => item.classList.contains("is-read")))).toBe(true);
  await reviewReminder.getByRole("link", { name: "Open record" }).click();
  await expect(page).toHaveURL(new RegExp(`recordId=${recordId}`));
  await page.getByRole("button", { name: /Notifications/ }).click();

  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.locator(".governance-message")).toContainText("submit recorded");
  await page.goto(`/branch/compliance?branchId=development-branch-01&recordId=${recordId}`);
  await expect(page.getByRole("heading", { name: "Branch compliance register" })).toBeVisible();
  await expect(page.getByRole("heading", { name: new RegExp(title) })).toBeVisible();
  await page.screenshot({ path: `test-results/mission09-branch-compliance-${testInfo.project.name}.png`, fullPage: true });

  await page.goto("/head-office/approvals");
  await expect(page.getByRole("heading", { name: "Review queue" })).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp(title) })).toBeVisible();
  await page.screenshot({ path: `test-results/mission09-approval-queue-${testInfo.project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: new RegExp(title) }).click();
  const reviewerSelect = page.getByLabel("Assign reviewer");
  const selfOption = reviewerSelect.locator("option").filter({ hasText: "Ephemeral E2E head-office reviewer" });
  await expect(selfOption).toHaveCount(1);
  await reviewerSelect.selectOption((await selfOption.getAttribute("value"))!);
  await page.getByRole("button", { name: "Assign reviewer" }).click();
  await expect(page.locator(".governance-message")).toContainText("creator or submitter cannot review");

  const assignedReviewerOption = reviewerSelect.locator("option").filter({ hasText: reviewerUsername });
  await reviewerSelect.selectOption((await assignedReviewerOption.getAttribute("value"))!);
  await page.getByRole("button", { name: "Assign reviewer" }).click();
  await expect(page.locator(".governance-message")).toContainText("assign recorded");
  await page.getByRole("button", { name: "Start review" }).click();
  await expect(page.locator(".governance-message")).toContainText("Only the assigned reviewer");

  const reviewerContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const reviewerPage = await reviewerContext.newPage();
  await reviewerPage.goto("/sign-in");
  await reviewerPage.getByLabel("Username").fill(reviewerUsername);
  await reviewerPage.getByLabel("Password").fill(reviewerPassword);
  await reviewerPage.getByRole("button", { name: "Sign in" }).click();
  await expect(reviewerPage).toHaveURL(/head-office/);
  await reviewerPage.goto("/head-office/approvals");
  await reviewerPage.getByRole("button", { name: new RegExp(title) }).click();
  await reviewerPage.getByRole("button", { name: "Start review" }).click();
  await expect(reviewerPage.locator(".governance-message")).toContainText("under review recorded");
  await reviewerPage.getByLabel("Decision reason").fill("Please add the client-supplied supporting reference.");
  await reviewerPage.getByRole("button", { name: "Request changes" }).click();
  await expect(reviewerPage.locator(".governance-message")).toContainText("changes requested recorded");

  await page.goto(`/head-office/compliance?recordId=${recordId}`);
  await expect(page.getByLabel("Requirement description")).toBeVisible();
  await page.getByLabel("Requirement description").fill("Revised synthetic description after requested changes.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("button", { name: "Submit for review" })).toBeVisible();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.locator(".governance-message")).toContainText("submit recorded");
  await reviewerPage.goto("/head-office/approvals");
  await reviewerPage.getByRole("button", { name: new RegExp(title) }).click();
  await reviewerPage.getByRole("button", { name: "Start review" }).click();
  await expect(reviewerPage.locator(".governance-message")).toContainText("under review recorded");
  await reviewerPage.getByLabel("Decision reason").fill("Synthetic local review completed for workflow verification.");
  const acceptButton = reviewerPage.getByRole("button", { name: "Accept internally" });
  await expect(acceptButton).toBeVisible();
  await expect(acceptButton).toBeEnabled();
  await acceptButton.scrollIntoViewIfNeeded();
  await acceptButton.click({ timeout: 10_000 });
  await expect(reviewerPage.locator(".governance-message")).toContainText("internally accepted recorded");
  await reviewerContext.close();

  await page.goto(`/head-office/compliance?recordId=${recordId}`);
  await expect(page.getByRole("heading", { name: new RegExp(title) })).toBeVisible();
  await page.getByRole("button", { name: "Load history" }).click();
  await expect(page.getByText("Record timeline")).toBeVisible();
  await expect(page.locator(".governance-history")).toContainText("changes_requested");
  await expect(page.locator(".governance-history")).toContainText("internally_accepted");
  await page.screenshot({ path: `test-results/mission09-review-history-${testInfo.project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: "Archive record" }).click();
  await page.getByRole("button", { name: "Restore record" }).click();
  await expect(page.locator(".governance-message")).toContainText("restore recorded");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/head-office/compliance");
  await expect(page.getByRole("heading", { name: "Compliance register" })).toBeVisible();
  const dimensions = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.client);
  await page.screenshot({ path: `test-results/mission09-compliance-mobile-${testInfo.project.name}.png`, fullPage: true });
});
