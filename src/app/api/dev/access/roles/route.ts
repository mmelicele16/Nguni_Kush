import { NextResponse, connection } from "next/server";
import { authorizeStaffApi } from "@/features/identity/server/management-guard";
import { listRoles } from "@/features/identity/server/staff-service";
export async function GET(request:Request){await connection();const access=await authorizeStaffApi(request,"roles.read");if(access.response)return access.response;return NextResponse.json({roles:await listRoles()},{headers:{"Cache-Control":"private, no-store"}})}
