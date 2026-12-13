// @vitest-environment node
import { randomBytes } from "node:crypto";
import { afterAll,beforeAll,describe,expect,it,vi } from "vitest";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { bootstrapLocalAdministrator,authenticate,getRequestPrincipal,localAuthCookies } from "@/features/identity/server/local-auth";
import { assignBranches,assignRoles,createStaff,provisionAccount } from "@/features/identity/server/staff-service";
import { GET as reportingGet } from "@/app/api/dev/reporting/reports/route";
import { PATCH as accountPatch } from "@/app/api/dev/access/staff/[staffId]/account/route";

const adminPassword=randomBytes(32).toString("base64url"),managerPassword=randomBytes(32).toString("base64url");
let admin:Awaited<ReturnType<typeof authenticate>>,manager:Awaited<ReturnType<typeof authenticate>>,managerStaffId="";
const db=()=>getDevelopmentDatabase();
function request(session:NonNullable<Awaited<ReturnType<typeof authenticate>>>,url:string,method="GET",body?:unknown){const headers=new Headers({cookie:`${localAuthCookies.session}=${session.session.token}; ${localAuthCookies.csrf}=${session.session.csrf}`});if(method!=="GET"){headers.set("origin","http://localhost:3000");headers.set("content-type","application/json");headers.set("x-csrf-token",session.session.csrf);}return new Request(url,{method,headers,...(body===undefined?{}:{body:JSON.stringify(body)})});}
beforeAll(async()=>{
  vi.stubEnv("NODE_ENV","development");process.env.NGUNI_KUSH_DB_PATH=":memory:";
  await bootstrapLocalAdministrator({username:"reporting-admin",displayName:"Synthetic reporting administrator",password:adminPassword});
  admin=await authenticate("reporting-admin",adminPassword,"reporting-admin");
  await db().prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES(?, 'head-office-administrator', ?)").run(admin!.identity.id,new Date().toISOString());
  admin=await authenticate("reporting-admin",adminPassword,"reporting-admin");
  const principal=(await getRequestPrincipal(request(admin!,"http://localhost:3000/api/dev/auth/status")))!;
  const staff=await createStaff({staffIdentifier:"REPORTING-TEST-STAFF",displayName:"Synthetic reporting branch manager",email:"",phone:"",jobTitle:"Local test",status:"active"},principal);managerStaffId=staff.id;
  await provisionAccount(staff.id,"reporting-manager",managerPassword,principal);await assignBranches(staff.id,["development-branch-01"],principal);await assignRoles(staff.id,["branch-manager"],principal);
  manager=await authenticate("reporting-manager",managerPassword,"reporting-manager");
});
afterAll(async ()=>{await db().close();delete process.env.NGUNI_KUSH_DB_PATH;vi.unstubAllEnvs();});

describe("development reporting API",()=>{
  it("requires head-office reporting scope and strictly validates report filters",async()=>{
    const denied=await reportingGet(request(manager!,"http://localhost:3000/api/dev/reporting/reports?report=branches"));
    const invalid=await reportingGet(request(admin!,"http://localhost:3000/api/dev/reporting/reports?report=deadlines&from=2026-02-31"));
    const unauthenticated=await reportingGet(new Request("http://localhost:3000/api/dev/reporting/reports?report=branches"));
    expect(denied.status).toBe(403);expect(invalid.status).toBe(400);expect(unauthenticated.status).toBe(401);
  });
  it("exports formula-safe filtered records and audits the export",async()=>{
    await db().prepare("UPDATE branches SET display_name=? WHERE id=?").run("=HYPERLINK(\"https://invalid.example\")","development-branch-01");
    const response=await reportingGet(request(admin!,"http://localhost:3000/api/dev/reporting/reports?report=branches&branchId=development-branch-01&format=csv"));
    const body=await response.text();expect(response.status).toBe(200);expect(response.headers.get("content-type")).toContain("text/csv");expect(body).toContain("'=HYPERLINK");
    const event=await db().prepare("SELECT action,details_json FROM access_audit_events WHERE action='report.csv_export' ORDER BY id DESC LIMIT 1").get() as {action:string;details_json:string};
    expect(event.action).toBe("report.csv_export");expect(JSON.parse(event.details_json)).toMatchObject({report:"branches",branchId:"development-branch-01",count:1});
  });
  it("removes reporting access immediately when a local account is disabled",async()=>{
    const disabled=await accountPatch(request(admin!,`http://localhost:3000/api/dev/access/staff/${managerStaffId}/account`,"PATCH",{status:"disabled"}),{params:await Promise.resolve({staffId:managerStaffId})});
    const next=await reportingGet(request(manager!,"http://localhost:3000/api/dev/reporting/reports?report=branches"));
    expect(disabled.status).toBe(200);expect(next.status).toBe(401);
  });
  it("keeps reporting endpoints unavailable outside local development",async()=>{
    vi.stubEnv("NODE_ENV","production");try{expect((await reportingGet(request(admin!,"http://localhost:3000/api/dev/reporting/reports?report=branches"))).status).toBe(404);}finally{vi.stubEnv("NODE_ENV","development");}
  });
});
