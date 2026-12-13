// @vitest-environment node
import { randomBytes } from "node:crypto";
import { afterAll,beforeAll,describe,expect,it,vi } from "vitest";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { assignBranches,assignRoles,createStaff,provisionAccount } from "@/features/identity/server/staff-service";
import { authenticate,bootstrapLocalAdministrator,getRequestPrincipal,localAuthCookies } from "@/features/identity/server/local-auth";
import { GET,POST } from "@/app/api/dev/product-information/route";
import { GET as mediaFile } from "@/app/api/dev/product-information/media/[mediaId]/file/route";
import { GET as reportGet } from "@/app/api/dev/reporting/reports/route";
import { getReportingService } from "@/server/reporting";

const adminPassword=randomBytes(32).toString("base64url"),reviewerPassword=randomBytes(32).toString("base64url"),branchPassword=randomBytes(32).toString("base64url");
let admin:Awaited<ReturnType<typeof authenticate>>,reviewer:Awaited<ReturnType<typeof authenticate>>,branchUser:Awaited<ReturnType<typeof authenticate>>,reviewerIdentityId="";
const db=()=>getDevelopmentDatabase();
function request(session:NonNullable<Awaited<ReturnType<typeof authenticate>>>,url:string,method="GET",body?:unknown){const headers=new Headers({cookie:`${localAuthCookies.session}=${session.session.token}; ${localAuthCookies.csrf}=${session.session.csrf}`});if(method!=="GET"){headers.set("origin","http://localhost:3000");headers.set("content-type","application/json");headers.set("x-csrf-token",session.session.csrf);}return new Request(url,{method,headers,...(body===undefined?{}:{body:JSON.stringify(body)})});}
beforeAll(async()=>{
 vi.stubEnv("NODE_ENV","development");process.env.NGUNI_KUSH_DB_PATH=":memory:";
 await bootstrapLocalAdministrator({username:"pim-api-admin",displayName:"Synthetic PIM administrator",password:adminPassword});admin=await authenticate("pim-api-admin",adminPassword,"pim-api-admin");await db().prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES(?, 'head-office-administrator', ?)").run(admin!.identity.id,new Date().toISOString());admin=await authenticate("pim-api-admin",adminPassword,"pim-api-admin");
 const principal=(await getRequestPrincipal(request(admin!,"http://localhost:3000/api/dev/auth/status")))!;
 const reviewerStaff=await createStaff({staffIdentifier:"PIM-REVIEWER-TEST",displayName:"Synthetic PIM reviewer",email:"",phone:"",jobTitle:"Local test",status:"active"},principal);await provisionAccount(reviewerStaff.id,"pim-api-reviewer",reviewerPassword,principal);await assignRoles(reviewerStaff.id,["head-office-reviewer"],principal);reviewerIdentityId=(await db().prepare("SELECT id FROM local_identities WHERE username=?").get("pim-api-reviewer") as {id:string}).id;reviewer=await authenticate("pim-api-reviewer",reviewerPassword,"pim-api-reviewer");
 const branchStaff=await createStaff({staffIdentifier:"PIM-BRANCH-TEST",displayName:"Synthetic PIM branch reader",email:"",phone:"",jobTitle:"Local test",status:"active"},principal);await provisionAccount(branchStaff.id,"pim-api-branch",branchPassword,principal);await assignBranches(branchStaff.id,["development-branch-01"],principal);await assignRoles(branchStaff.id,["branch-operator"],principal);branchUser=await authenticate("pim-api-branch",branchPassword,"pim-api-branch");
});
afterAll(async ()=>{await db().close();delete process.env.NGUNI_KUSH_DB_PATH;vi.unstubAllEnvs();});

describe("development internal product-information API",()=>{
 it("enforces authenticated head-office and branch association reads",async()=>{
  expect((await GET(new Request("http://localhost:3000/api/dev/product-information"))).status).toBe(401);
  expect((await GET(request(branchUser!,"http://localhost:3000/api/dev/product-information"))).status).toBe(404);
  const denied=await GET(request(branchUser!,"http://localhost:3000/api/dev/product-information?branchId=development-branch-02"));expect(denied.status).toBe(404);
 });
 it("rejects malformed mutation payloads without saving records or successful audit events",async()=>{
  const beforeRecords=Number((await db().prepare("SELECT COUNT(*) n FROM product_information_records").get() as {n:number}).n),beforeAudit=Number((await db().prepare("SELECT COUNT(*) n FROM access_audit_events WHERE action='product_information.created'").get() as {n:number}).n);
  const response=await POST(request(admin!,"http://localhost:3000/api/dev/product-information","POST",{action:"create",record:{internalIdentifier:"BAD-01",referenceCode:"",displayName:"bad type",description:{unexpected:true},categoryId:null,tags:[],internalNotes:"",attributes:{}}}));expect(response.status).toBe(400);
  expect(Number((await db().prepare("SELECT COUNT(*) n FROM product_information_records").get() as {n:number}).n)).toBe(beforeRecords);expect(Number((await db().prepare("SELECT COUNT(*) n FROM access_audit_events WHERE action='product_information.created'").get() as {n:number}).n)).toBe(beforeAudit);
 });
 it("supports internal category, attribute, draft, review, branch reference and report workflows",async()=>{
  const categoryResult=await POST(request(admin!,"http://localhost:3000/api/dev/product-information","POST",{action:"save-category",category:{id:null,name:"Synthetic local category",description:"No business classification implied.",parentId:null}}));expect(categoryResult.status).toBe(200);
  const categoryPayload=await categoryResult.json() as {categories:Array<{id:string}>};const categoryId=categoryPayload.categories.find(x=>x.id)! .id;
  const attrResult=await POST(request(admin!,"http://localhost:3000/api/dev/product-information","POST",{action:"save-attribute",attribute:{id:null,name:"Synthetic descriptor",description:"",valueType:"options",required:true,options:["sample-a","sample-b"]}}));expect(attrResult.status).toBe(200);
  const attrPayload=await attrResult.json() as {attributes:Array<{id:string;name:string}>};const attrId=attrPayload.attributes.find(x=>x.name==="Synthetic descriptor")!.id;
  const invalidAttr=await POST(request(admin!,"http://localhost:3000/api/dev/product-information","POST",{action:"create",record:{internalIdentifier:"PIM-INVALID-01",referenceCode:"",displayName:"Synthetic",description:"Synthetic body.",categoryId, tags:[],internalNotes:"",attributes:{[attrId]:"not-an-option"}}}));expect(invalidAttr.status).toBe(400);
  const create=await POST(request(admin!,"http://localhost:3000/api/dev/product-information","POST",{action:"create",record:{internalIdentifier:"PIM-API-01",referenceCode:"",displayName:"Neutral synthetic record",description:"Synthetic local-only content.",categoryId,tags:["synthetic"],internalNotes:"",attributes:{[attrId]:"sample-a"}}}));expect(create.status).toBe(201);const created=(await create.json() as {record:{id:string;version:number;status:string}}).record;
  const assigned=await POST(request(admin!,"http://localhost:3000/api/dev/product-information","POST",{action:"record-action",id:created.id,operation:{action:"assign-reviewer",version:created.version,reviewerId:reviewerIdentityId,note:"",branchIds:[],mediaIds:[],primaryMediaId:null}}));expect(assigned.status).toBe(200);const assignedRecord=(await assigned.json() as {record:{version:number}}).record;
  const submitted=await POST(request(admin!,"http://localhost:3000/api/dev/product-information","POST",{action:"record-action",id:created.id,operation:{action:"submit",version:assignedRecord.version,reviewerId:reviewerIdentityId,note:"",branchIds:[],mediaIds:[],primaryMediaId:null}}));expect(submitted.status).toBe(200);const submittedRecord=(await submitted.json() as {record:{version:number;status:string}}).record;expect(submittedRecord.status).toBe("submitted");
  const selfApproval=await POST(request(admin!,"http://localhost:3000/api/dev/product-information","POST",{action:"record-action",id:created.id,operation:{action:"accept-internally",version:submittedRecord.version,reviewerId:null,note:"Attempted self approval.",branchIds:[],mediaIds:[],primaryMediaId:null}}));expect(selfApproval.status).toBe(409);
  const accepted=await POST(request(reviewer!,"http://localhost:3000/api/dev/product-information","POST",{action:"record-action",id:created.id,operation:{action:"accept-internally",version:submittedRecord.version,reviewerId:null,note:"Internal information review only.",branchIds:[],mediaIds:[],primaryMediaId:null}}));expect(accepted.status).toBe(200);const acceptedRecord=(await accepted.json() as {record:{id:string;version:number;status:string}}).record;expect(acceptedRecord.status).toBe("internally_accepted");
  const linked=await POST(request(admin!,"http://localhost:3000/api/dev/product-information","POST",{action:"record-action",id:created.id,operation:{action:"associate-branches",version:acceptedRecord.version,reviewerId:null,note:"",branchIds:["development-branch-01"],mediaIds:[],primaryMediaId:null}}));expect(linked.status).toBe(200);
  const branchResponse=await GET(request(branchUser!,"http://localhost:3000/api/dev/product-information?branchId=development-branch-01"));expect(branchResponse.status).toBe(200);expect(await branchResponse.text()).toContain("Neutral synthetic record");
  const productReport=await reportGet(request(admin!,"http://localhost:3000/api/dev/reporting/reports?report=product-information"));expect(productReport.status).toBe(200);expect(await productReport.text()).toContain("Neutral synthetic record");
  const adminPrincipal=await getRequestPrincipal(request(admin!,"http://localhost:3000/api/dev/auth/status"));const officeDashboard=await getReportingService().headOffice(adminPrincipal!);expect(officeDashboard.metrics.find(item=>item.id==="product-info-accepted")?.value).toBe(1);
  const branchPrincipal=await getRequestPrincipal(request(branchUser!,"http://localhost:3000/api/dev/auth/status"));const branchDashboard=await getReportingService().branch(branchPrincipal!,"development-branch-01");expect(branchDashboard?.metrics.find(item=>item.id==="product-info")?.value).toBe(10);
  const deniedFile=await mediaFile(request(branchUser!,"http://localhost:3000/api/dev/product-information/media/not-associated/file?branchId=development-branch-01"),{params:await Promise.resolve({mediaId:"not-associated"})});expect(deniedFile.status).toBe(404);
  expect((await db().prepare("SELECT action FROM product_information_review_events WHERE record_id=? ORDER BY id").all(created.id)).map((x)=>x.action)).toContain("accept-internally");
 });
 it("keeps local management endpoints unavailable in production mode",async()=>{vi.stubEnv("NODE_ENV","production");try{expect((await GET(request(admin!,"http://localhost:3000/api/dev/product-information"))).status).toBe(404);}finally{vi.stubEnv("NODE_ENV","development");}});
});
