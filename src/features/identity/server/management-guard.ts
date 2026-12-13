import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { getRequestPrincipal, isAuthenticatedAndAllowed, isLocalAuthAvailable, validateCsrf } from "./local-auth";
import { can, hasHeadOfficeScope } from "../domain/permissions";
import type { PermissionId } from "../domain/permissions";

async function getBranchScope(path: string, request: Request): Promise<string | null> {
  const db = getDevelopmentDatabase();
  const parts = new URL(request.url).pathname.split("/").filter(Boolean);
  const managementIndex = parts.indexOf("management"); const resource = parts[managementIndex + 1];
  if (resource === "branches" && parts[managementIndex + 2]) return parts[managementIndex + 2];
  if (resource === "activity") return new URL(request.url).searchParams.get("branchId");
    if (resource === "content" && parts[managementIndex + 2] === "categories") return null;
  if (resource === "content" || resource === "media") {
    if (resource === "media" && ["collections","quality"].includes(parts[managementIndex + 2] ?? "")) return null;
    const queryBranch = new URL(request.url).searchParams.get("branchId"); if (queryBranch) return queryBranch;
    if (resource === "content" && parts[managementIndex + 2] && parts[managementIndex + 2] !== "categories") {
      const row = await db.prepare("SELECT branch_id FROM internal_content_records WHERE id=?").get(parts[managementIndex + 2]) as {branch_id:string|null}|undefined; return row?.branch_id ?? null;
    }
    if (resource === "media" && parts[managementIndex + 2]) {
      const row = await db.prepare("SELECT branch_id FROM media_assets WHERE id=?").get(parts[managementIndex + 2]) as {branch_id:string|null}|undefined; return row?.branch_id ?? null;
    }
    if (request.method !== "GET") {
      const query = new URL(request.url).searchParams.get("branchId"); if (query) return query;
      try {
        if (resource === "content") { const body=await request.clone().json() as {scope?:unknown;branchId?:unknown}; if(body.scope==="branch"&&typeof body.branchId==="string")return body.branchId; }
        if (resource === "media" && request.headers.get("content-type")?.includes("multipart/form-data")) { const form=await request.clone().formData(); if(form.get("scope")==="branch"&&typeof form.get("branchId")==="string")return form.get("branchId") as string; }
      } catch { /* The route handler returns the canonical payload validation response. */ }
      return null;
    }
    // A branch-scoped listing must declare its branch. No implicit branch context is trusted.
    return null;
  }
  return null;
}

function requiredPermission(request: Request): PermissionId | null {
  const path = new URL(request.url).pathname;
  if (path.includes("/hero-carousel")) {
    if (path.endsWith("/review")) return "hero-carousel.review";
    if (path.endsWith("/publish")) return "hero-carousel.publish";
    return request.method === "GET" ? "hero-carousel.read" : "hero-carousel.manage";
  }
  if (path.endsWith("/organization")) return request.method === "GET" ? "organization.read" : "organization.manage";
  if (path.includes("/branches")) return request.method === "GET" ? "branch.read" : "branch.manage";
  if (path.endsWith("/activity")) return "activity.read";
  if (path.includes("/content/categories")) return request.method === "GET" ? "content.read" : "content.manage";
  if (path.includes("/content")) return request.method === "GET" ? "content.read" : "content.manage";
  if (path.includes("/media") && path.endsWith("/file")) return "media.read";
  if (path.includes("/media") && path.endsWith("/review")) return "media.review";
  if (path.includes("/media")) return request.method === "GET" ? "media.read" : "media.manage";
  return null;
}

export async function authorizeManagementApi(request: Request): Promise<Response | null> {
  if (!isLocalAuthAvailable()) return Response.json({ message: "Development management endpoints are unavailable." }, { status: 404 });
  const permission = requiredPermission(request);
  if (!permission) return Response.json({ message: "This operation is not available." }, { status: 404 });
  if (!(["GET", "HEAD", "OPTIONS"].includes(request.method)) && !await validateCsrf(request)) return Response.json({ message: "The local security token is missing or invalid. Refresh and retry." }, { status: 403 });
  const path=new URL(request.url).pathname; const categoryScope=path.includes("/content/categories");
  const organizationMediaConfig=path.includes("/media/collections")||path.includes("/media/quality");
  const currentBranchId = await getBranchScope(path, request);
  let access = await isAuthenticatedAndAllowed(request, permission, currentBranchId, !categoryScope);
  if(access.response)return access.response;
  if(!["GET","HEAD","OPTIONS"].includes(request.method)&&currentBranchId){
    try {
      let proposed:string|null|undefined;
      if(request.headers.get("content-type")?.includes("application/json")){const body=await request.clone().json() as {scope?:unknown;branchId?:unknown};if(body.scope==="organization")proposed=null;else if(body.scope==="branch"&&typeof body.branchId==="string")proposed=body.branchId;}
      if(proposed!==undefined&&proposed!==currentBranchId){access=await isAuthenticatedAndAllowed(request,permission,proposed);if(access.response)return access.response;}
    } catch { /* Payload validation remains the route's responsibility. */ }
  }
  if(path.endsWith("/organization")&&!hasHeadOfficeScope(access.principal!))return Response.json({message:"Head-office scope is required."},{status:403});
  if(path.includes("/hero-carousel")&&!hasHeadOfficeScope(access.principal!))return Response.json({message:"Explicit head-office scope is required for the hero carousel."},{status:403});
  if(organizationMediaConfig&&!hasHeadOfficeScope(access.principal!))return Response.json({message:"Head-office scope is required to manage shared media collections and quality rules."},{status:403});
  if(categoryScope&&request.method!=="GET"&&!hasHeadOfficeScope(access.principal!))return Response.json({message:"Head-office scope is required to manage shared categories."},{status:403});
  return null;
}

export async function authorizeStaffApi(request: Request, permission: "staff.read" | "staff.manage" | "roles.read" | "roles.manage", branchId?: string | null, staffId?: string): Promise<{ principal?: import("../domain/permissions").LocalPrincipal; response?: Response }> {
  if (!isLocalAuthAvailable()) return { response: Response.json({ message: "Local development access endpoints are unavailable." }, { status: 404 }) };
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && !await validateCsrf(request)) return { response: Response.json({ message: "The local security token is missing or invalid. Refresh and retry." }, { status: 403 }) };
  const principal = await getRequestPrincipal(request);
  if (!principal) return { response: Response.json({ message: "Sign in is required." }, { status: 401 }) };
  if (!can(principal, permission)) return { response: Response.json({ message: "You do not have permission for this action." }, { status: 403 }) };
  const localSystemAdministrator = principal.roleIds.includes("system-administrator");
  if (staffId && !hasHeadOfficeScope(principal) && !localSystemAdministrator) {
    const db = getDevelopmentDatabase();
    const assigned = await db.prepare("SELECT branch_id FROM branch_memberships WHERE staff_id=? AND revoked_at IS NULL").all(staffId) as Array<{branch_id:string}>;
    if (!assigned.some((item) => principal.branchIds.includes(item.branch_id))) return { response: Response.json({ message: "This staff record is outside your assigned access." }, { status: 403 }) };
    if(permission.endsWith("manage") && assigned.some((item)=>!principal.branchIds.includes(item.branch_id)))return {response:Response.json({message:"This staff member has access to another branch and requires head-office administration."},{status:403})};
  }
  if (branchId && !hasHeadOfficeScope(principal) && !principal.branchIds.includes(branchId)) return { response: Response.json({ message: "This branch is outside your assigned access." }, { status: 403 }) };
  if (!branchId && !staffId && (permission.startsWith("staff.") || permission.startsWith("roles.")) && !hasHeadOfficeScope(principal) && !localSystemAdministrator) return { response: Response.json({ message: "An explicit branch scope is required." }, { status: 403 }) };
  return { principal };
}
