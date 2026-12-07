import { expect, test } from "@playwright/test";

test("public placeholder branch selection survives reload and is reflected in context", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Choose a preview branch" }).click();
  const picker = page.getByRole("dialog", { name: "Choose a branch" });
  await picker.getByRole("button", { name: /Branch 03 · placeholder/ }).click();
  await expect(page.locator(".branch-information-panel")).toContainText("Branch 03 · placeholder");
  await expect(page).toHaveURL(/\/branches\/development-branch-03$/);
  await page.reload();
  await expect(page.locator(".branch-information-panel")).toContainText("Branch 03 · placeholder");
  await expect(page.getByRole("button", { name: "Selected preview branch" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".branch-information-panel")).toContainText("No public listings configured");
  await page.goto("/");
  const project = test.info().project.name;
  await page.screenshot({ path: test.info().outputPath(`mission13-storefront-${project}.png`), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: test.info().outputPath(`mission13-storefront-mobile-${project}.png`), fullPage: true });
});

test("carousel images, controls, customer destinations, and internal management are functional", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await page.screenshot({ path: test.info().outputPath(`mission13b2-customer-desktop-${test.info().project.name}.png`) });
  const carousel = page.getByRole("region", { name: "Featured information" });
  await expect(carousel.getByRole("heading", { level: 2 })).toHaveText("Landscape study");
  await expect(carousel.locator(".hero-carousel__watermark")).toHaveText("Development sample · not published");
  await expect(carousel.locator(".hero-carousel__pagination button")).toHaveCount(4);
  await carousel.scrollIntoViewIfNeeded();
  await expect.poll(() => carousel.locator(".hero-carousel__visual img").evaluate((image: HTMLImageElement) => image.naturalWidth), { timeout: 10_000 }).toBeGreaterThan(0);
  await carousel.getByRole("button", { name: "Next slide" }).click();
  await expect(carousel.getByRole("heading", { level: 2 })).toHaveText("Space study");
  await carousel.focus();
  await page.keyboard.press("ArrowRight");
  await expect(carousel.getByRole("heading", { level: 2 })).toHaveText("Pattern study");
  await carousel.getByRole("button", { name: "Pause carousel" }).click();
  await expect(carousel.getByRole("button", { name: "Play carousel" })).toBeVisible();
  const customerNavigation = () => page.getByRole("navigation", { name: "Customer navigation" });
  await customerNavigation().getByRole("link", { name: "Explore" }).click();
  await expect(page).toHaveURL(/\/merchandise$/);
  await customerNavigation().getByRole("link", { name: "Branches" }).click();
  await expect(page).toHaveURL(/\/branches$/);
  await page.getByRole("link", { name: "Open Branch 01 · placeholder details" }).click();
  await expect(page).toHaveURL(/\/branches\/development-branch-01$/);
  const customerPrimaryNavigation = page.getByRole("navigation", { name: "Customer navigation" }).first();
  const accountLink = customerPrimaryNavigation.getByRole("link", { name: "Account", exact: true });
  await expect(accountLink).toHaveAttribute("href", "/account");
  await accountLink.click();
  await expect(page).toHaveURL(/\/account$/);

  await page.goto("/");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: test.info().outputPath(`mission13b2-customer-mobile-${test.info().project.name}.png`) });

  await page.goto("/head-office/hero-carousel");
  await expect(page.getByRole("heading", { level: 1, name: "Hero carousel" })).toBeVisible();
  const carouselRows = page.locator(".hero-carousel-row");
  await expect(carouselRows.filter({ hasText: "Landscape study" })).toHaveCount(1);
  await expect(carouselRows.filter({ hasText: "Space study" })).toHaveCount(1);
  await expect(carouselRows.filter({ hasText: "Pattern study" })).toHaveCount(1);
  await expect(carouselRows.filter({ hasText: "Neighbourhood study" })).toHaveCount(1);
  const managedImages = page.locator(".hero-carousel-row__thumbnail img");
  for (let index = 0; index < 4; index += 1) {
    await managedImages.nth(index).scrollIntoViewIfNeeded();
    await expect.poll(() => managedImages.nth(index).evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0), { timeout: 15_000 }).toBe(true);
  }
  await page.screenshot({ path: test.info().outputPath(`mission13b2-carousel-management-${test.info().project.name}.png`) });
  await page.getByRole("button", { name: "New slide" }).click();
  const persistenceTitle = `Persistence check ${Date.now()}`;
  await page.getByLabel("Title", { exact: true }).fill(persistenceTitle);
  await page.getByLabel("Description", { exact: true }).fill("Local-only management persistence test.");
  await page.getByLabel("Informational destination").selectOption("branches");
  await page.getByLabel("Select protected image").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Save local draft" }).click();
  const savedSlideRow = page.locator(".hero-carousel-row").filter({ hasText: persistenceTitle });
  await expect(savedSlideRow).toBeVisible();
  await page.reload();
  await expect(page.locator(".hero-carousel-row").filter({ hasText: persistenceTitle })).toBeVisible();
  await savedSlideRow.click();
  const archiveResponse = page.waitForResponse((response) => response.url().includes("/api/dev/management/hero-carousel/") && response.request().method() === "PATCH", { timeout: 30_000 });
  await page.getByRole("button", { name: "Archive slide" }).click();
  expect((await archiveResponse).status()).toBe(200);
  await expect(page.locator(".hero-carousel-workspace__message[role='status']")).toHaveText("Slide state updated.", { timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Restore slide" })).toBeVisible();
});

test("carousel management API denies anonymous and non-business administrator access", async ({ page }) => {
  const browser = page.context().browser();
  if (!browser) throw new Error("A browser is required for the isolated system-administrator permission check.");
  const anonymousContext = await browser.newContext();
  await anonymousContext.clearCookies();
  expect(await anonymousContext.cookies()).toEqual([]);
  const baseURL = test.info().project.use.baseURL as string;
  const anonymous = await anonymousContext.request.get(new URL("/api/dev/management/hero-carousel", baseURL).toString());
  expect(anonymous.status(), `Anonymous request returned ${anonymous.status()} from ${anonymous.url()}: ${(await anonymous.text()).slice(0, 300)}`).toBeGreaterThanOrEqual(400);
  await anonymousContext.close();
  const systemAdminContext = await browser.newContext({ storageState: ".local/e2e-system-admin-auth-state.json" });
  const systemAdmin = await systemAdminContext.request.get(`${baseURL}/api/dev/management/hero-carousel`);
  expect(systemAdmin.status()).toBe(403);
  await systemAdminContext.close();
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
  await expect(page.locator(".customer-branch-directory > li")).toHaveCount(4);
  await expect(page.locator("body")).toContainText("Development placeholder · public location details not supplied.");
  await page.screenshot({ path: test.info().outputPath(`mission13-branches-${test.info().project.name}.png`), fullPage: true });

  const branchLink = page.getByRole("link", { name: "Open Branch 01 · placeholder details" });
  await branchLink.click();
  await expect(page).toHaveURL(/\/branches\/development-branch-01$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Branch 01 · placeholder");
  await expect(page.locator(".branch-information-panel")).toContainText("Development placeholder · public location details have not been supplied.");
  await expect(page.locator(".branch-information-panel")).toContainText("No public listings configured");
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
