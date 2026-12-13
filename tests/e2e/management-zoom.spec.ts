import { expect, test } from "@playwright/test";

const reviewWidths = [390, 430, 520, 960];

test("head-office branch directory and editor reflow without page overflow", async ({ page }, testInfo) => {
  test.setTimeout(60_000);

  for (const width of reviewWidths) {
    await page.setViewportSize({ width, height: 790 });

    for (const { route, heading } of [
      { route: "/head-office/branches", heading: "Branch directory" },
      { route: "/head-office/branches/development-branch-01", heading: "Branch 01 · placeholder" },
    ]) {
      await page.goto(route);
      await expect(page.locator("#workspace-main")).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);

      const overflow = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        elements: Array.from(document.querySelectorAll<HTMLElement>("body *"))
          .filter((element) => element.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
          .filter((element) => !element.closest(".hours-table-wrap"))
          .slice(0, 8)
          .map((element) => ({
            tag: element.tagName.toLowerCase(),
            className: typeof element.className === "string" ? element.className : "",
            right: Math.round(element.getBoundingClientRect().right),
          })),
      }));

      expect(overflow.scrollWidth, `${route} at ${width}px: ${JSON.stringify(overflow.elements)}`).toBeLessThanOrEqual(overflow.clientWidth + 1);
      expect(overflow.elements, `${route} at ${width}px has content outside the viewport`).toEqual([]);
      const routeName = route.endsWith("/branches") ? "directory" : "branch-detail";
      await page.screenshot({ path: testInfo.outputPath(`${routeName}-${width}px.png`), fullPage: true });
    }
  }
});
