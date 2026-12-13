import { NextResponse } from "next/server";
import { authorizeCompliance, getComplianceDataSource, localGovernanceUnavailable, staffBelongsToBranch, staffExists } from "@/server/compliance";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { validateComplianceRecord } from "@/features/compliance/domain/validation";
import { hasHeadOfficeScope } from "@/features/identity/domain/permissions";
const fail=(message:string,status=400)=>NextResponse.json({message},{status,headers:{"Cache-Control":"no-store"}});
export async function GET(request:Request){
  const url=new URL(request.url), branchId=url.searchParams.get("branchId"), scope=url.searchParams.get("scope"),state=url.searchParams.get("state"),q=(url.searchParams.get("q")??"").trim().toLocaleLowerCase(),category=url.searchParams.get("categoryId");
  const access=await authorizeCompliance(request,"compliance.read",null,branchId);if(access.response)return access.response;
  if(scope!==null&&!['organization','branch'].includes(scope)||state!==null&&!['draft','submitted','under_review','changes_requested','internally_accepted','rejected','withdrawn','archived'].includes(state)||branchId!==null&&branchId.length>100||url.searchParams.has("q")&&(url.searchParams.get("q")??"").length>200)return fail("Invalid compliance register filters.");
  if(scope==="organization"&&!hasHeadOfficeScope(access.principal!))return fail("Organisation scope is restricted.",403);
  const rows=(await getComplianceDataSource().list()).filter(r=>r.state!=="archived"||url.searchParams.get("includeArchived")==="true")
    .filter(r=>!scope||r.scope===scope).filter(r=>!branchId||r.branchId===branchId)
    .filter(r=>hasHeadOfficeScope(access.principal!)||r.scope==="branch"&&!!r.branchId&&access.principal!.branchIds.includes(r.branchId))
    .filter(r=>!state||r.state===state).filter(r=>!category||r.categoryId===category).filter(r=>url.searchParams.get("assignedToMe")!=="true"||r.assignedReviewerIdentityId===access.principal!.identityId)
    .filter(r=>!q||[r.title,r.requirementDescription,r.referenceIdentifier,r.issuingAuthority].some(v=>v.toLocaleLowerCase().includes(q)));
  return NextResponse.json({records:rows},{headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request){
  const unavailable=localGovernanceUnavailable();if(unavailable)return unavailable;
  let body:unknown;try{body=await request.json();}catch{return fail("Submit valid JSON.");}
  const parsed=validateComplianceRecord(body);if(!parsed.value)return NextResponse.json({message:"Check the highlighted fields.",issues:parsed.errors},{status:400,headers:{"Cache-Control":"no-store"}});
  const v=parsed.value, access=await authorizeCompliance(request,"compliance.manage",null,v.scope==="organization"?"__organization__":v.branchId);if(access.response)return access.response;const principal=access.principal!;
  if(v.scope==="organization"&&!hasHeadOfficeScope(principal))return fail("Only authorized head-office staff can create organisation records.",403);
  if(v.scope==="branch"&&(!v.branchId||!principal.branchIds.includes(v.branchId)&&!hasHeadOfficeScope(principal)))return fail("This branch is outside your assigned access.",403);
  const db=getDevelopmentDatabase();
  if(v.categoryId&&!await db.prepare("SELECT 1 FROM compliance_categories WHERE id=? AND archived_at IS NULL").get(v.categoryId))return fail("Choose an available category.");
  if(v.responsibleStaffId&&!await staffExists(v.responsibleStaffId))return fail("Choose an existing staff record.");if(v.responsibleStaffId&&v.branchId&&!await staffBelongsToBranch(v.responsibleStaffId,v.branchId))return fail("Responsible staff must belong to the selected branch.");
  try{return NextResponse.json({record:await getComplianceDataSource().create(v,principal.identityId)},{status:201,headers:{"Cache-Control":"no-store"}});}catch{return fail("The record could not be saved.",409);}
}
