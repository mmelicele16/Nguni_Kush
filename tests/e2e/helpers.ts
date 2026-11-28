import type { Page } from "@playwright/test";

export async function secureMutationHeaders(page: Page): Promise<Record<string,string>> {
  const csrf=await page.evaluate(()=>document.cookie.split("; ").find(value=>value.startsWith("nguni_dev_csrf="))?.split("=")[1]??"");
  return { origin:new URL(page.url()).origin, "x-csrf-token":decodeURIComponent(csrf) };
}
