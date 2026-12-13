import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { SqliteComplianceDataSource } from "@/data/sqlite/sqlite-compliance-data-source";
import { can, hasHeadOfficeScope, type LocalPrincipal, type PermissionId } from "@/features/identity/domain/permissions";
import { getRequestPrincipal, isLocalAuthAvailable, validateCsrf } from "@/features/identity/server/local-auth";
import type { ComplianceRecord } from "@/features/compliance/domain/models";
export const getComplianceDataSource=()=>new SqliteComplianceDataSource();
export function localGovernanceUnavailable():Response|null {return isLocalAuthAvailable()?null:Response.json({message:"Local governance endpoints are unavailable."},{status:404,headers:{"Cache-Control":"no-store"}});}
export async function authorizeCompliance(request:Request, permission:PermissionId, record?:ComplianceRecord|null, requestedBranch?:string|null):Promise<{principal?:LocalPrincipal;response?:Response}> {
  const unavailable=localGovernanceUnavailable();if(unavailable)return {response:unavailable};
  if(!["GET","HEAD","OPTIONS"].includes(request.method)&&!await validateCsrf(request))return {response:Response.json({message:"The local security token is missing or invalid. Refresh and retry."},{status:403,headers:{"Cache-Control":"no-store"}})};
  const principal=await getRequestPrincipal(request); if(!principal)return {response:Response.json({message:"Sign in is required."},{status:401,headers:{"Cache-Control":"no-store"}})};
  if(!can(principal,permission))return {response:Response.json({message:"You do not have permission for this action."},{status:403,headers:{"Cache-Control":"no-store"}})};
  const organizationOnly=requestedBranch==="__organization__", identityOnly=requestedBranch==="__notification__";
  const branchId=record?.branchId??(organizationOnly||identityOnly?null:requestedBranch??null);
  if(organizationOnly&&!hasHeadOfficeScope(principal))return {response:Response.json({message:"Head-office scope is required."},{status:403,headers:{"Cache-Control":"no-store"}})};
  if(record?.scope==="organization"&&!hasHeadOfficeScope(principal))return {response:Response.json({message:"Organisation scope is restricted to authorized head-office staff."},{status:403,headers:{"Cache-Control":"no-store"}})};
  if(record?.scope==="branch"&&branchId&&!hasHeadOfficeScope(principal)&&!principal.branchIds.includes(branchId))return {response:Response.json({message:"This branch is outside your assigned access."},{status:403,headers:{"Cache-Control":"no-store"}})};
  if(!record&&!branchId&&!hasHeadOfficeScope(principal)&&!identityOnly)return {response:Response.json({message:"An explicit branch scope is required."},{status:403,headers:{"Cache-Control":"no-store"}})};
  if(requestedBranch&&!organizationOnly&&!identityOnly&&!hasHeadOfficeScope(principal)&&!principal.branchIds.includes(requestedBranch))return {response:Response.json({message:"This branch is outside your assigned access."},{status:403,headers:{"Cache-Control":"no-store"}})};
  return {principal};
}
export async function staffBelongsToBranch(staffId:string,branchId:string):Promise<boolean> {return !!await getDevelopmentDatabase().prepare("SELECT 1 FROM branch_memberships WHERE staff_id=? AND branch_id=? AND revoked_at IS NULL").get(staffId,branchId);}
export async function staffExists(staffId:string):Promise<boolean> {return !!await getDevelopmentDatabase().prepare("SELECT 1 FROM staff_members WHERE id=? AND archived_at IS NULL").get(staffId);}
