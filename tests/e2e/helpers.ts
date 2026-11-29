import type { Page } from "@playwright/test";
import type { Browser } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";

export async function secureMutationHeaders(page: Page): Promise<Record<string,string>> {
  const csrf=await page.evaluate(()=>document.cookie.split("; ").find(value=>value.startsWith("nguni_dev_csrf="))?.split("=")[1]??"");
  return { origin:new URL(page.url()).origin, "x-csrf-token":decodeURIComponent(csrf) };
}

export async function createInternalReviewer(page:Page,suffix:string){
  const headers={...await secureMutationHeaders(page),"content-type":"application/json"};const id=randomUUID();const username=`reviewer-${randomUUID().slice(0,10)}`;const password=`${randomBytes(24).toString("base64url")}aA1!`;
  const created=await page.request.post("/api/dev/access/staff",{headers,data:{staffIdentifier:`VS-${id.slice(0,12)}`,displayName:`Synthetic reviewer ${suffix}`,email:"",phone:"",jobTitle:"Local test reviewer",status:"active"}});if(!created.ok())throw new Error(`Could not create local review fixture: ${created.status()} ${await created.text()}`);const staff=(await created.json() as {staff:{id:string}}).staff;
  const account=await page.request.post(`/api/dev/access/staff/${staff.id}/account`,{headers,data:{username,password}});if(!account.ok())throw new Error(`Could not provision local reviewer identity: ${account.status()} ${await account.text()}`);
  const assigned=await page.request.put(`/api/dev/access/staff/${staff.id}/roles`,{headers,data:{roleIds:["head-office-reviewer"]}});if(!assigned.ok())throw new Error(`Could not assign local reviewer role: ${assigned.status()} ${await assigned.text()}`);return{username,password};
}

export async function openReviewerSession(browser:Browser,baseURL:string,credentials:{username:string;password:string}){const context=await browser.newContext();const page=await context.newPage();await page.goto(`${baseURL}/sign-in`);await page.getByLabel("Username").fill(credentials.username);await page.getByLabel("Password").fill(credentials.password);await page.getByRole("button",{name:"Sign in"}).click();await page.waitForURL(/head-office/,{timeout:15_000});return{context,page};}
