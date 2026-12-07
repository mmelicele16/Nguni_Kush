import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const screenshots=resolve(".local/verification/mission13b3");
test("synthetic catalogue, product media and authorized inventory workspaces render",async({page})=>{
 test.setTimeout(180_000);
 await mkdir(screenshots,{recursive:true});
 await page.goto("/merchandise");
 await expect(page.getByRole("heading",{name:/Everyday goods/})).toBeVisible();
 await expect(page.locator(".demo-product-card")).toHaveCount(40);
 const images=page.locator(".demo-product-card__image img");await expect(images).toHaveCount(40);
 await expect(images.nth(0)).toHaveAttribute("loading","eager");await expect(images.nth(0)).toHaveAttribute("fetchpriority","high");await expect(images.nth(1)).toHaveAttribute("loading","lazy");await expect(images.nth(1)).toHaveAttribute("fetchpriority","auto");
 for(let index=0;index<40;index++){await images.nth(index).scrollIntoViewIfNeeded();await expect.poll(()=>images.nth(index).evaluate((image:HTMLImageElement)=>image.complete&&image.naturalWidth>0),{timeout:15000}).toBe(true);}
 await page.screenshot({path:resolve(screenshots,"catalogue-desktop.png"),fullPage:true});
 await page.getByLabel("Search merchandise").fill("canvas");await expect(page.locator(".demo-product-card")).toHaveCount(4);
 await page.getByLabel("Search merchandise").fill("");await page.getByRole("button",{name:"Drinkware"}).click();await expect(page.locator(".demo-product-card")).toHaveCount(8);
 await page.getByRole("button",{name:"All items"}).click();await page.getByRole("button",{name:"Choose a preview branch"}).click();await page.getByRole("dialog",{name:"Choose a branch"}).getByRole("button",{name:/Branch 02 · placeholder/}).click();await expect.poll(()=>new URL(page.url()).searchParams.get("branchId"),{timeout:15000}).toBe("development-branch-02");await expect(page.locator(".demo-catalogue__context").first()).toContainText("Branch context · Branch 02 · placeholder");
 await page.getByRole("link",{name:/Fieldwork Tee/}).click();await expect(page).toHaveURL(/\/merchandise\/demo-apparel-01\?branchId=development-branch-02$/,{timeout:15000});await expect(page.getByRole("heading",{name:"Fieldwork Tee"})).toBeVisible({timeout:15000});const titleContrast=await page.locator(".demo-detail__info h1").evaluate((heading)=>{const luminance=(color:string)=>{const values=color.match(/[\d.]+/g)?.slice(0,3).map(Number)??[];const linear=values.map((value)=>{const channel=value/255;return channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4;});return 0.2126*linear[0]+0.7152*linear[1]+0.0722*linear[2];};const foreground=luminance(getComputedStyle(heading).color);const background=luminance(getComputedStyle(heading.closest(".demo-catalogue")!).backgroundColor);return (Math.max(foreground,background)+0.05)/(Math.min(foreground,background)+0.05);});expect(titleContrast).toBeGreaterThanOrEqual(4.5);await expect(page.locator(".demo-detail__gallery button")).toHaveCount(2);
 await page.screenshot({path:resolve(screenshots,"item-detail-desktop.png"),fullPage:true});await page.getByRole("button",{name:"View illustration 2"}).click();await expect(page.getByRole("button",{name:"View illustration 2"})).toHaveAttribute("aria-pressed","true");
 await page.setViewportSize({width:390,height:844});await page.goto("/merchandise");await page.screenshot({path:resolve(screenshots,"catalogue-mobile.png"),fullPage:true});
 await page.goto("/head-office/products");await expect(page.getByRole("heading",{name:/Product information/})).toBeVisible();await page.screenshot({path:resolve(screenshots,"product-information-editor.png"),fullPage:true});
 await page.goto("/branch/inventory?branchId=development-branch-01");await expect(page.getByRole("heading",{name:/Inventory preview/})).toBeVisible();await expect(page.getByRole("cell",{name:"Reference NK-DEMO-001"})).toBeVisible();await page.screenshot({path:resolve(screenshots,"branch-inventory.png"),fullPage:true});
 await page.goto("/head-office/inventory");await expect(page.getByRole("heading",{name:/Consolidated inventory preview/})).toBeVisible();await expect(page.getByRole("cell",{name:"Branch 01 · placeholder"}).first()).toBeVisible();await page.screenshot({path:resolve(screenshots,"consolidated-inventory.png"),fullPage:true});
});
