import { NextResponse } from "next/server";
import { authorizeStaffApi } from "@/features/identity/server/management-guard";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { permissionIds } from "@/features/identity/domain/permissions";
export async function PUT(request:Request,{params}:{params:Promise<{roleId:string}>}){
 const {roleId}=await params;const access=await authorizeStaffApi(request,"roles.manage");if(access.response)return access.response;
 if(!access.principal!.roleIds.includes("system-administrator"))return NextResponse.json({message:"Only the local system administrator may change role definitions."},{status:403});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({message:"Submit valid JSON."},{status:400})}
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).length!==1||!Array.isArray((body as {permissionIds?:unknown}).permissionIds)||!(body as {permissionIds:unknown[]}).permissionIds.every(item=>typeof item==="string"&&permissionIds.includes(item as typeof permissionIds[number])))return NextResponse.json({message:"Provide only recognized permission identifiers."},{status:400});
 if(roleId==="system-administrator")return NextResponse.json({message:"The bootstrap administrator grant cannot be edited."},{status:403});
 const selected=[...new Set((body as {permissionIds:string[]}).permissionIds)];const db=getDevelopmentDatabase();if(!await db.prepare("SELECT 1 FROM access_roles WHERE id=?").get(roleId))return NextResponse.json({message:"Role not found."},{status:404});
 try{await db.transaction(async()=>{await db.prepare("DELETE FROM role_permissions WHERE role_id=?").run(roleId);for(const id of selected)await db.prepare("INSERT INTO role_permissions(role_id,permission_id) VALUES(?,?)").run(roleId,id);await db.prepare("INSERT INTO access_audit_events(actor_identity_id,action,occurred_at,details_json) VALUES(?,?,?,?)").run(access.principal!.identityId,"access.role_permissions_updated",new Date().toISOString(),JSON.stringify({roleId,permissionIds:selected}));});return NextResponse.json({roleId,permissionIds:selected});}catch{return NextResponse.json({message:"Role permissions could not be saved."},{status:500})}
}
