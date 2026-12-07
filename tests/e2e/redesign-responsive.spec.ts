import { expect, test } from "@playwright/test";
import { secureMutationHeaders } from "./helpers";

const widths = [360, 390, 430, 768, 1024, 1440, 1920] as const;

test("all three workspaces remain usable across the requested responsive widths", async ({ page }) => {
  test.setTimeout(90_000);
  const emptyHours = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => ({ day, closed: false, opensAt: "", closesAt: "" }));
  await page.goto("/head-office");
  const headers=await secureMutationHeaders(page);
  await page.request.put("/api/dev/management/organization", { headers, data: { displayName: "Nguni_Kush", address: "", contactEmail: "", contactPhone: "" } });
  await page.request.put("/api/dev/management/branches/development-branch-04", { headers, data: { displayName: "Branch 04 · placeholder", address: "", contactName: "", contactEmail: "", contactPhone: "", administrativeStatus: "active", operatingHours: emptyHours } });
  const routes = [
    { path: "/", heading: "", name: "customer" },
    { path: "/branch", heading: "Branch 01 · placeholder", name: "branch" },
    { path: "/head-office", heading: "Organisation overview", name: "head-office" },
  ] as const;

  for (const route of routes) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 500 ? 820 : 1000 });
      await page.goto(route.path);
      if (route.name === "customer") {
        await expect(page.getByRole("region", { name: "Featured information" }).getByRole("heading", { level: 2 })).toBeVisible();
      } else {
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(route.heading);
      }
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        overflowers: [...document.querySelectorAll<HTMLElement>("body *")].map((element) => {
          const rect = element.getBoundingClientRect();
          const chain: { tag: string; selector: string; width: number; clientWidth: number; overflow: string }[] = [];
          let current: HTMLElement | null = element;
          while (current && chain.length < 5) {
            const rect = current.getBoundingClientRect();
            chain.push({ tag: current.tagName, selector: current.className.toString().slice(0, 70), width: Math.round(rect.width), clientWidth: current.clientWidth, overflow: getComputedStyle(current).overflowX });
            current = current.parentElement;
          }
          return { selector: element.className.toString().slice(0, 70), left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), chain };
        }).filter((element) => element.left < -1 || element.right > document.documentElement.clientWidth + 1).slice(0, 8),
      }));
      expect(dimensions.document, `${route.name} horizontal overflow at ${width}px: ${JSON.stringify(dimensions.overflowers)}`).toBeLessThanOrEqual(dimensions.viewport);

      if (width === 390 || width === 1440) {
        await page.screenshot({ path: `test-results/redesign-${route.name}-${width}.png` });
      }
      if (route.name !== "customer") {
        const sidebar = page.locator(".workspace-sidebar");
        if (width < 900) await expect(sidebar).toBeHidden();
        else await expect(sidebar).toBeVisible();
      }
    }
  }
});

test("mobile module drawer is keyboard-accessible and the customer surface hides management navigation", async ({ page }) => {
  let documentNavigations = 0;
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documentNavigations += 1;
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/branch");
  const allSections = page.getByRole("button", { name: "All sections" });
  await allSections.focus();
  await page.keyboard.press("Enter");
  const drawer = page.getByRole("dialog", { name: "All sections" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("link", { name: "Staff directory" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await allSections.click();
  await expect(drawer).toBeVisible();
  const beforeWorkspaceNavigation = documentNavigations;
  await drawer.getByRole("link", { name: "Media library" }).click();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL((url) => url.pathname === "/branch/media");
  expect(documentNavigations).toBe(beforeWorkspaceNavigation);

  await page.goto("/head-office");
  const headOfficeSections = page.getByRole("button", { name: "All sections" });
  await headOfficeSections.click();
  const headOfficeDrawer = page.getByRole("dialog", { name: "All sections" });
  await headOfficeDrawer.getByRole("link", { name: "Hero carousel" }).click();
  await expect(headOfficeDrawer).toBeHidden();
  await expect(page).toHaveURL((url) => url.pathname === "/head-office/hero-carousel");

  await page.goto("/");
  const customerNavigation = page.getByRole("navigation", { name: "Customer navigation" });
  await expect(customerNavigation).toBeVisible();
  await expect(customerNavigation.getByRole("link", { name: /branch workspace|head office/i })).toHaveCount(0);
  await expect(page.getByText("Development workspaces")).toBeHidden();
  await expect(page.locator(".dev-switcher")).toHaveCount(0);
});
