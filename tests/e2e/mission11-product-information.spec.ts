import { expect, test } from "@playwright/test";
import { deflateSync } from "node:zlib";
import { createInternalReviewer, openReviewerSession, secureMutationHeaders } from "./helpers";

function onePixelPng(): Buffer {
  const crc32 = (bytes: Buffer) => { let crc = 0xffffffff; for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i += 1) crc = (crc & 1) ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1; } return (crc ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => { const typeBytes = Buffer.from(type); const length = Buffer.alloc(4); length.writeUInt32BE(data.length); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([typeBytes, data]))); return Buffer.concat([length, typeBytes, data, crc]); };
  const header = Buffer.alloc(13); header.writeUInt32BE(1, 0); header.writeUInt32BE(1, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.from([0,229,223,205,255]))), chunk("IEND", Buffer.alloc(0))]);
}

test("internal product information workspace supports draft, classification, association and responsive detail", async ({ page,browser }, testInfo) => {
  test.setTimeout(60_000);
  page.on("pageerror", (error) => console.error("Mission 11 browser error:", error.message));
  const suffix = `${testInfo.project.name}-${testInfo.workerIndex}`;
  const categoryName = `Synthetic category ${suffix}`;
  const productName = `Neutral internal record ${suffix}`;
  const mediaName = `Synthetic internal media ${suffix}`;

  await page.goto("/head-office/products");
  const mediaUpload = await page.request.post("/api/dev/management/media", { headers: await secureMutationHeaders(page), multipart: {
    file: { name: "synthetic-reference.png", mimeType: "image/png", buffer: onePixelPng() },
    title: mediaName, description: "", altText: "", scope: "organization", branchId: "", sourceInformation: "", ownershipInformation: "", provenance: "unknown_source", sourceMediaId: "",
  } });
  expect(mediaUpload.status(), await mediaUpload.text()).toBe(201);
  const uploaded = await mediaUpload.json() as { media: { id: string } };
  const reviewerCredentials=await createInternalReviewer(page,suffix);const list=await page.request.get("/api/dev/management/media");const reviewer=(await list.json() as {reviewers:Array<{id:string;displayName:string}>}).reviewers.find(item=>item.displayName===`Synthetic reviewer ${suffix}`);expect(reviewer).toBeTruthy();const reviewHeaders={...(await secureMutationHeaders(page)),"content-type":"application/json"};
  const assigned=await page.request.post(`/api/dev/management/media/${uploaded.media.id}/review`,{headers:reviewHeaders,data:{action:"assign",reviewerId:reviewer!.id}});expect(assigned.ok(),await assigned.text()).toBeTruthy();const submitted=await page.request.post(`/api/dev/management/media/${uploaded.media.id}/review`,{headers:reviewHeaders,data:{action:"submit"}});expect(submitted.ok(),await submitted.text()).toBeTruthy();
  const reviewerSession=await openReviewerSession(browser,new URL(page.url()).origin,reviewerCredentials);const accepted=await reviewerSession.page.request.post(`/api/dev/management/media/${uploaded.media.id}/review`,{headers:{...(await secureMutationHeaders(reviewerSession.page)),"content-type":"application/json"},data:{action:"approved_internal",note:"Synthetic-only automated test media."}});expect(accepted.ok(),await accepted.text()).toBeTruthy();await reviewerSession.context.close();

  await expect(page.getByRole("heading", { name: "Product information", level: 1 })).toBeVisible();
  await page.screenshot({ path: `test-results/mission11-pim-empty-${suffix}.png` });

  await page.getByRole("button", { name: "Categories & attributes" }).click();
  await expect(page.getByRole("heading", { name: "Categories" })).toBeVisible();
  await page.getByLabel("Category name").fill(categoryName);
  await page.getByRole("button", { name: "Create category" }).click();
  await expect(page.getByRole("status")).toContainText("Classification saved.");
  await expect(page.getByRole("listitem").filter({ hasText: categoryName })).toBeVisible();
  await page.screenshot({ path: `test-results/mission11-pim-classification-${suffix}.png` });

  await page.getByRole("button", { name: "Records" }).click();
  await page.getByRole("button", { name: "New draft" }).click();
  const editor = page.locator("form.pim-editor");
  await editor.getByLabel("Internal identifier").fill(`SYN-${testInfo.workerIndex}-${Date.now()}`);
  await editor.getByLabel("Internal reference code").fill("LOCAL-ONLY");
  await editor.getByLabel("Display name").fill(productName);
  await editor.getByLabel("Draft description").fill("Neutral synthetic content used only to verify local product information workflows.");
  await editor.getByLabel("Category").selectOption({ label: categoryName });
  await editor.getByLabel("Tags").fill("synthetic, local-only");
  await editor.getByLabel("Internal notes").fill("Not a real product and not for commercial use.");
  await page.screenshot({ path: `test-results/mission11-pim-editor-${suffix}.png` });
  await editor.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("heading", { name: productName })).toBeVisible();
  await expect(page.locator(".pim-badges .status-label")).toContainText("draft");
  await expect(page.getByText("Approved internal media")).toBeVisible();
  const mediaOption = page.locator(".pim-media-option").filter({ hasText: mediaName });
  await mediaOption.locator('input[type="checkbox"]').check();
  await mediaOption.getByRole("radio").check();
  await page.getByRole("button", { name: "Save media order & primary selection" }).click();
  await expect(page.getByRole("status")).toContainText("associate media complete");
  await page.screenshot({ path: `test-results/mission11-pim-detail-${suffix}.png` });
  await page.locator(".pim-media-section").screenshot({ path: `test-results/mission11-pim-media-association-${suffix}.png` });
  await page.locator(".pim-review").screenshot({ path: `test-results/mission11-pim-review-${suffix}.png` });
  await mediaOption.locator('input[type="checkbox"]').uncheck();
  await expect(page.getByText("All current media references will be removed when saved.")).toBeVisible();
  await page.getByRole("button", { name: "Save media order & primary selection" }).click();
  await expect(page.getByRole("status")).toContainText("associate media complete");
  await expect(mediaOption.locator('input[type="checkbox"]')).not.toBeChecked();
  const preservedMedia = await page.request.get(`/api/dev/management/media?search=${encodeURIComponent(mediaName)}`);
  expect(preservedMedia.ok()).toBeTruthy();
  expect(await preservedMedia.text()).toContain(mediaName);

  await page.getByLabel("Branch 01 · placeholder").check();
  await page.getByRole("button", { name: "Save branch associations" }).click();
  await expect(page.getByRole("status")).toContainText("associate branches complete");
  await page.goto("/");
  await expect(page.getByText(productName)).toHaveCount(0);
  const branchResponse = await page.goto("/branch/product-information?branchId=development-branch-01");
  expect(branchResponse?.status(), "Branch product-information route should render").toBe(200);
  await expect(page.getByRole("heading", { name: "Associated product information" })).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp(productName) })).toBeVisible();
  await page.getByRole("button", { name: new RegExp(productName) }).click();
  await expect(page.getByRole("heading", { name: productName })).toBeVisible();
  await expect(page.getByText(/No availability or stock meaning is implied/)).toBeVisible();

  if (testInfo.project.name === "mobile-chromium") {
    await page.setViewportSize({ width: 390, height: 844 });
    const widths = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: window.innerWidth }));
    expect(widths.document).toBeLessThanOrEqual(widths.viewport);
    await page.screenshot({ path: "test-results/mission11-pim-branch-reference-mobile.png", fullPage: true });
  } else {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: "test-results/mission11-pim-branch-reference-desktop.png", fullPage: true });
  }
});
