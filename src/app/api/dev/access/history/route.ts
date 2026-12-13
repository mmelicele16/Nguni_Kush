import { NextResponse } from "next/server";
import { authorizeStaffApi } from "@/features/identity/server/management-guard";
import { listAccessHistory } from "@/features/identity/server/staff-service";
export async function GET(request:Request){const staffId=new URL(request.url).searchParams.get("staffId")??undefined;const access=await authorizeStaffApi(request,staffId?"staff.read":"roles.read",null,staffId);if(access.response)return access.response;return NextResponse.json({events:await listAccessHistory(staffId)},{headers:{"Cache-Control":"private, no-store"}})}
