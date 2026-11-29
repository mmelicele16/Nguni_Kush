import { expect, test } from "@playwright/test";

test("public placeholder branch selection survives reload and is reflected in context", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Choose a preview branch" }).click();
  const picker = page.getByRole("dialog", { name: "Choose a branch" });
  await picker.getByRole("button", { name: /Branch 03 · placeholder/ }).click();
  await expect(page.locator(".branch-catalogue h3")).toHaveText("Branch 03 · placeholder");
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await expect(page.locator(".branch-catalogue h3")).toHaveText("Branch 03 · placeholder");
  await expect(page.getByRole("button", { name: /Branch 03 · placeholder/ }).first()).toBeVisible();
  await expect(page.locator(".branch-catalogue")).toContainText("No branch listings supplied");
  const project = test.info().project.name;
  await page.screenshot({ path: test.info().outputPath(`mission13-storefront-${project}.png`), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: test.info().outputPath(`mission13-storefront-mobile-${project}.png`), fullPage: true });
});

test("public information routes disclose missing approved content and only public branch placeholders", async ({ page }) => {
  for (const route of ["/about", "/contact", "/privacy", "/terms", "/accessibility"]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Content is awaiting client review")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/password verifier|session secret/i);
    await page.screenshot({ path: test.info().outputPath(`mission13-${route.slice(1)}-${test.info().project.name}.png`), fullPage: true });
  }

  await page.goto("/branches");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Choose a preview branch");
  await expect(page.locator(".public-branch-list li")).toHaveCount(4);
  await expect(page.locator("body")).toContainText("public address, contact and operating hours are not configured");
  await page.screenshot({ path: test.info().outputPath(`mission13-branches-${test.info().project.name}.png`), fullPage: true });

  const branchLink = page.getByRole("link", { name: "View details" }).first();
  await branchLink.click();
  await expect(page).toHaveURL(/\/branches\/development-branch-01$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Branch 01 · placeholder");
  await expect(page.locator("body")).toContainText("Public details are not configured");
  await expect(page.locator("body")).not.toContainText(/\+\d{7,}|@[^\s]+\.[^\s]+|\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/i);
  await page.screenshot({ path: test.info().outputPath(`mission13-branch-detail-${test.info().project.name}.png`), fullPage: true });

  await page.goto("/faq");
  await expect(page.getByRole("heading", { name: "Can I place an order?" })).toBeVisible();
  await expect(page.locator("body")).toContainText("does not accept purchases, payments, orders, delivery, or collection requests");
  await page.screenshot({ path: test.info().outputPath(`mission13-faq-${test.info().project.name}.png`), fullPage: true });
});

test("public navigation is keyboard accessible and layouts fit target widths", async ({ page }) => {
  test.setTimeout(120_000);
  const routes = ["/", "/branches", "/about", "/contact", "/privacy", "/terms", "/accessibility", "/faq"];
  for (const width of [360, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }));
      expect(dimensions.document, `${route} overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport + 1);
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  for (let index = 0; index < 6; index += 1) {
    await page.keyboard.press("Tab");
    if (await page.getByRole("link", { name: "Skip to content" }).evaluate((element) => element === document.activeElement)) break;
  }
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.getByRole("button", { name: "Choose a preview branch" }).focus();
  await page.keyboard.press("Enter");
  const picker = page.getByRole("dialog", { name: "Choose a branch" });
  await expect(picker).toBeVisible();
  await page.screenshot({ path: test.info().outputPath(`mission13-branch-picker-mobile-${test.info().project.name}.png`) });
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(page.getByRole("button", { name: "Choose a preview branch" })).toBeFocused();
  await page.screenshot({ path: test.info().outputPath(`mission13-storefront-mobile-nav-${test.info().project.name}.png`), fullPage: true });

  // Use a fresh page because full-page screenshots above temporarily alter
  // Chromium's viewport while capturing fixed-position navigation.
  const clearancePage = await page.context().newPage();
  for (const viewport of [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 430, height: 900 }]) {
    await clearancePage.setViewportSize(viewport);
    for (const route of ["/", "/about"]) {
      await clearancePage.goto(route);
      const footer = clearancePage.locator(route === "/" ? ".customer-footer" : ".public-info-footer");
      const finalLink = clearancePage.getByRole("link", { name: route === "/" ? "Accessibility" : "FAQ", exact: true }).last();
      await finalLink.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
      const finalLinkBounds = await finalLink.boundingBox();
      const mobileNavigationBounds = await clearancePage.locator(".customer-mobile-tabs").boundingBox();
      await expect(footer, `${route} footer at ${viewport.width}px`).toBeVisible();
      expect(finalLinkBounds, `${route} final link at ${viewport.width}px`).not.toBeNull();
      expect(mobileNavigationBounds, `${route} mobile navigation at ${viewport.width}px`).not.toBeNull();
      expect(finalLinkBounds!.y + finalLinkBounds!.height, `${route} final link should clear mobile navigation at ${viewport.width}px`)
        .toBeLessThanOrEqual(mobileNavigationBounds!.y + 1);
      await finalLink.click();
      await expect(clearancePage).toHaveURL(route === "/" ? /\/accessibility$/ : /\/faq$/);
    }
  }
  await clearancePage.close();
  await page.evaluate(() => { document.documentElement.style.zoom = "200%"; });
  await page.setViewportSize({ width: 195, height: 844 });
  const zoomDimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }));
  expect(zoomDimensions.document).toBeLessThanOrEqual(zoomDimensions.viewport + 1);
});

test("anonymous customers cannot access internal records or protected media bytes", async ({ page }) => {
  const browser = page.context().browser();
  if (!browser) throw new Error("The browser context is unavailable for anonymous access verification.");
  const anonymous = await browser.newContext();
  const baseURL = test.info().project.use.baseURL as string;
  await anonymous.clearCookies();
  const cookieNames = (await anonymous.cookies()).map(({ name }) => name);
  expect(cookieNames).toEqual([]);
  for (const route of [
    "/api/dev/management/content",
    "/api/dev/management/media",
    "/api/dev/product-information",
    "/api/dev/management/media/unknown-media-id/file",
  ]) {
    const response = await anonymous.request.get(`${baseURL}${route}`, { maxRedirects: 0 });
    const contentType = response.headers()["content-type"] ?? "";
    const payload = contentType.includes("application/json") ? await response.json() as Record<string, unknown> : {};
    expect(response.status(), `anonymous access to ${route}; final URL ${response.url()}; ${contentType}; JSON keys: ${Object.keys(payload).join(",")}`).toBeGreaterThanOrEqual(400);
  }
  await anonymous.close();
});
