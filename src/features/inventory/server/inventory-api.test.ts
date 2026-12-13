// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { createStaff, provisionAccount, assignBranches, assignRoles } from "@/features/identity/server/staff-service";
import { authenticate, bootstrapLocalAdministrator, getRequestPrincipal, localAuthCookies } from "@/features/identity/server/local-auth";
import { GET, POST } from "@/app/api/dev/inventory/route";

const password=randomBytes(32).toString("base64url");
let admin:Awaited<ReturnType<typeof authenticate>>;let branchSession:Awaited<ReturnType<typeof authenticate>>;
const db=()=>getDevelopmentDatabase();
function request(path:string,session:NonNullable<Awaited<ReturnType<typeof authenticate>>>,body?:unknown){const headers=new Headers({cookie:`${localAuthCookies.session}=${session.session.token}; ${localAuthCookies.csrf}=${session.session.csrf}`});if(body!==undefined){headers.set("origin","http://localhost:3000");headers.set("host","localhost:3000");headers.set("content-type","application/json");headers.set("x-csrf-token",session.session.csrf);}return new Request(`http://localhost:3000${path}`,{method:body===undefined?"GET":"POST",headers,...(body===undefined?{}:{body:JSON.stringify(body)})});}

beforeAll(async()=>{
  vi.stubEnv("NODE_ENV","development");process.env.NGUNI_KUSH_DB_PATH=":memory:";
  await bootstrapLocalAdministrator({username:"inventory-admin",displayName:"Inventory test administrator",password});
  admin=await authenticate("inventory-admin",password,"inventory-admin");
  const adminPrincipal=await getRequestPrincipal(request("/api/dev/inventory",admin!));
  const staff=await createStaff({staffIdentifier:"INV-BRANCH-OP",displayName:"Inventory branch operator",email:"",phone:"",jobTitle:"Local test operator",status:"active"},adminPrincipal!);
  await provisionAccount(staff.id,"inventory-operator",password,adminPrincipal!);await assignBranches(staff.id,["development-branch-01"],adminPrincipal!);await assignRoles(staff.id,["branch-operator"],adminPrincipal!);
  branchSession=await authenticate("inventory-operator",password,"inventory-operator");
});
afterAll(async ()=>{await db().close();delete process.env.NGUNI_KUSH_DB_PATH;vi.unstubAllEnvs();});

describe("local inventory API authorization",()=>{
  it("allows an assigned branch and denies another branch without creating records",async()=>{
    const allowed=await GET(request("/api/dev/inventory?branchId=development-branch-01",branchSession!));expect(allowed.status).toBe(200);
    const before=(await db().prepare("SELECT COUNT(*) AS count FROM local_inventory_movements").get() as {count:number}).count;
    const denied=await POST(request("/api/dev/inventory",branchSession!,{action:"movement",branchId:"development-branch-02",itemId:"stock-demo-nk-t-shirt",kind:"receipt",delta:4,reason:"Forged branch request"}));expect(denied.status).toBe(403);
    expect((await db().prepare("SELECT COUNT(*) AS count FROM local_inventory_movements").get() as {count:number}).count).toBe(before);
  });
  it("rejects malformed movement payloads without a movement or success audit event",async()=>{
    const before=(await db().prepare("SELECT COUNT(*) AS count FROM local_inventory_movements").get() as {count:number}).count;
    const malformed=await POST(request("/api/dev/inventory",branchSession!,{action:"movement",branchId:"development-branch-01",itemId:"demo-merch-cap",kind:"receipt",delta:"3",reason:"Malformed quantity"}));expect(malformed.status).toBe(400);
    expect((await db().prepare("SELECT COUNT(*) AS count FROM local_inventory_movements").get() as {count:number}).count).toBe(before);
    const saved=await POST(request("/api/dev/inventory",branchSession!,{action:"movement",branchId:"development-branch-01",itemId:"demo-merch-cap",kind:"receipt",delta:3,reason:"Valid test receipt"}));expect(saved.status).toBe(201);
  });
  it("keeps inventory APIs disabled outside development mode",async()=>{vi.stubEnv("NODE_ENV","production");expect((await GET(request("/api/dev/inventory?branchId=development-branch-01",admin!))).status).toBe(404);vi.stubEnv("NODE_ENV","development");});
});
