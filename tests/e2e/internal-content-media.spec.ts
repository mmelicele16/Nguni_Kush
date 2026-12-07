import { expect, test } from "@playwright/test";
import { createInternalReviewer, openReviewerSession, secureMutationHeaders } from "./helpers";
import { deflateSync } from "node:zlib";

function onePixelPng(): Buffer {
  const crc32 = (bytes: Buffer) => {
    let crc = 0xffffffff;
    for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i += 1) crc = (crc & 1) ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1; }
    return (crc ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const typeBytes = Buffer.from(type); const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])));
    return Buffer.concat([length, typeBytes, data, crc]);
  };
  const header = Buffer.alloc(13); header.writeUInt32BE(1, 0); header.writeUInt32BE(1, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.from([0, 229, 223, 205, 255]))), chunk("IEND", Buffer.alloc(0))]);
}

test("internal drafts, media upload, review and Visual Studio stay local and private", async ({ page, browser }, testInfo) => {
  test.setTimeout(60_000);
  await page.goto("/head-office/content");
  await expect(page.getByRole("heading", { name: "Internal content" })).toBeVisible();
  await page.getByRole("button", { name: "Create internal draft" }).click();
  const editor = page.locator("form.content-editor");
  const draftTitle = `Local internal ${testInfo.project.name}`;
  await editor.getByLabel("Title").fill(draftTitle);
  await editor.getByLabel("Content").fill("Internal-only development draft.");
  await editor.getByRole("button", { name: "Save draft" }).click();
  await expect(page.locator(".content-workspace__feedback--success")).toContainText("Draft saved to the local development database");
  await expect(page.getByRole("heading", { name: draftTitle })).toBeVisible();
  await page.screenshot({ path: `test-results/mission-07-content-${testInfo.project.name}.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/mission-07-content-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(page.getByText(draftTitle)).toHaveCount(0);

  await page.goto("/head-office/media");
  const uploadForm = page.locator(".media-upload-panel form");
  await uploadForm.getByLabel("Title").fill(`Local image ${testInfo.project.name}`);
  await uploadForm.locator('input[type="file"]').setInputFiles({
    name: "development-pixel.png",
    mimeType: "image/png",
    buffer: onePixelPng(),
  });
  await page.getByRole("button", { name: "List" }).click();
  await expect(page.locator(".media-grid--list")).toBeVisible();
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  await uploadForm.getByRole("button", { name: "Save internal image" }).click();
  await expect(page.locator(".content-workspace__feedback--success")).toContainText("saved to local development storage");
  await expect(page.getByText("Original filename").locator(".." )).toContainText("development-pixel.png");
  const credentials=await createInternalReviewer(page,testInfo.project.name);const mediaTile=page.locator(".media-tile").filter({hasText:`Local image ${testInfo.project.name}`});await mediaTile.click();
  const assign=await page.request.post(`/api/dev/management/media/${(await page.request.get("/api/dev/management/media").then(r=>r.json()) as {media:Array<{id:string;title:string}>}).media.find(m=>m.title===`Local image ${testInfo.project.name}`)!.id}/review`,{headers:{...(await secureMutationHeaders(page)),"content-type":"application/json"},data:{action:"assign",reviewerId:(await page.request.get("/api/dev/management/media").then(r=>r.json()) as {reviewers:Array<{id:string;displayName:string}>}).reviewers.find(r=>r.displayName.startsWith("Synthetic reviewer"))!.id}});expect(assign.ok(),await assign.text()).toBeTruthy();
  const mediaId=(await page.request.get("/api/dev/management/media").then(r=>r.json()) as {media:Array<{id:string;title:string}>}).media.find(m=>m.title===`Local image ${testInfo.project.name}`)!.id;
  const submit=await page.request.post(`/api/dev/management/media/${mediaId}/review`,{headers:{...(await secureMutationHeaders(page)),"content-type":"application/json"},data:{action:"submit"}});expect(submit.ok(),await submit.text()).toBeTruthy();
  const reviewer=await openReviewerSession(browser,new URL(page.url()).origin,credentials);const result=await reviewer.page.request.post(`/api/dev/management/media/${mediaId}/review`,{headers:{...(await secureMutationHeaders(reviewer.page)),"content-type":"application/json"},data:{action:"approved_internal",note:"Internal source review only"}});expect(result.ok(),await result.text()).toBeTruthy();await reviewer.context.close();
  await page.reload();await page.locator(".media-tile").filter({hasText:`Local image ${testInfo.project.name}`}).click();await expect(page.locator(".media-detail")).toContainText("Approved for internal use");
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Select an image" })).toBeVisible();
  await page.getByLabel("Include archived").check();
  await page.getByRole("button", { name: /Local image/ }).click();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByRole("status")).toContainText("Image restored");
  await page.screenshot({ path: `test-results/mission-07-media-${testInfo.project.name}.png`, fullPage: true });
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.screenshot({ path: "test-results/mission-07-media-tablet.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/head-office/visual-studio");
  await expect(page.getByRole("heading", { name: "Visual Studio", level: 1 })).toBeVisible();
  const studioUpload = page.locator(".media-upload-panel form");
  await studioUpload.getByLabel("Title").fill(`Edited derivative ${testInfo.project.name}`);
  await studioUpload.getByLabel("New version / replacement candidate source (optional)").selectOption({ label: `Local image ${testInfo.project.name} · development-pixel.png` });
  await studioUpload.locator('input[type="file"]').setInputFiles({ name: "derived-pixel.png", mimeType: "image/png", buffer: onePixelPng() });
  await studioUpload.getByRole("button", { name: "Save internal image" }).click();
  await expect(page.locator(".content-workspace__feedback--success")).toContainText("saved to local development storage");
  await expect(page.locator(".visual-studio-compare figure")).toHaveCount(2);
  await expect(page.getByText("No AI image service is connected.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const widths = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: window.innerWidth }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
  await page.screenshot({ path: "test-results/mission-07-visual-studio-mobile.png", fullPage: true });
});

test("invalid image bytes are rejected without creating a media record", async ({ page }) => {
  await page.goto("/head-office/media");
  const before = await page.request.get("/api/dev/management/media");
  expect(before.ok()).toBeTruthy();
  const existing = (await before.json() as { media: Array<{ originalFilename: string }> }).media.length;
  const response = await page.request.post("/api/dev/management/media", { headers: await secureMutationHeaders(page), multipart: {
    file: { name: "../../not-an-image.png", mimeType: "image/png", buffer: Buffer.from("not an image") },
    title: "Invalid development upload", description: "", altText: "", scope: "organization", branchId: "",
    sourceInformation: "", ownershipInformation: "", provenance: "unknown_source", sourceMediaId: "",
  } });
  expect(response.status()).toBe(400);
  const after = await page.request.get("/api/dev/management/media");
  expect((await after.json() as { media: Array<{ originalFilename: string }> }).media).toHaveLength(existing);
});
