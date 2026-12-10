import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("customer entry points, local account and authorized workspace selection are connected",async({page})=>{
  await page.goto("/");
  await expect(page.getByRole("navigation",{name:"Customer navigation"}).getByRole("link",{name:"Branches"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Account"})).toBeVisible();
  await page.getByRole("button",{name:"Account"}).click();
  await page.getByRole("dialog").getByRole("link",{name:"Open account"}).click();
  await page.goto("/account");
  await expect(page.getByRole("heading",{name:/Welcome,/})).toBeVisible();
  const officeWorkspace = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Head-office console" }) });
  await expect(officeWorkspace.getByRole("link", { name: "Open" })).toHaveAttribute("href", "/head-office");
  await page.goto("/workspace");
  await expect(page.getByRole("heading",{name:"Choose a workspace"})).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading",{name:"Development access console"})).toHaveCount(0);
  const systemState = JSON.parse(await readFile(".local/e2e-system-admin-auth-state.json", "utf8")) as { cookies: Array<{name:string;value:string}> };
  const systemCookie = systemState.cookies.map(({name,value})=>`${name}=${value}`).join("; ");
  const adminPage = await page.request.get("/admin", { headers: { Cookie: systemCookie } });
  expect(adminPage.status()).toBe(200);
  expect(await adminPage.text()).toContain("Development access console");
  expect((await page.request.get("/api/dev/management/organization", {headers:{Cookie:systemCookie}})).status()).toBe(403);
  expect((await page.request.get("/api/dev/governance/compliance/reviewers", {headers:{Cookie:systemCookie}})).status()).toBe(403);
  expect((await page.request.get("/api/dev/access/staff", {headers:{Cookie:systemCookie}})).status()).toBe(200);
});

test("local inventory movements are functional and visible through branch and head-office routes",async({page})=>{
  await page.goto("/branch/inventory?branchId=development-branch-01");
  await expect(page.getByRole("heading",{name:"Inventory preview", exact:true})).toBeVisible();
  await expect(page.getByRole("cell",{name:"NK-DEMO-101",exact:true})).toBeVisible();
  await page.getByRole("combobox",{name:"Item"}).first().selectOption({label:"NK-DEMO-101 · Single pre-roll"});
  await page.getByRole("combobox",{name:"Movement"}).selectOption("receipt");
  await page.getByLabel("Quantity change").fill("2");
  await page.getByLabel("Reason").fill("Playwright local receipt");
  const movementResponse = page.waitForResponse((response) => response.request().method() === "POST" && new URL(response.url()).pathname === "/api/dev/inventory", { timeout: 30_000 });
  await page.getByRole("button",{name:"Save local movement"}).click();
  expect((await movementResponse).status()).toBe(201);
  await expect(page.locator(".workspace-notice[role='status']")).toContainText("movement saved");
  await expect(page.locator(".inventory-table tr").filter({hasText:"NK-DEMO-101"})).toContainText("2");
  await page.goto("/head-office/inventory");
  await expect(page.getByRole("heading",{name:"Inventory preview",exact:true})).toBeVisible();
  await expect(page.getByText("Playwright local receipt")).toBeVisible();
});

test("unauthenticated local inventory endpoints fail closed",async({browser})=>{
  const context=await browser.newContext({storageState:{cookies:[],origins:[]}});const page=await context.newPage();
  await page.goto("/");
  const response=await page.request.get("/api/dev/inventory?branchId=development-branch-01");
  expect(response.status()).toBe(401);await context.close();
});
