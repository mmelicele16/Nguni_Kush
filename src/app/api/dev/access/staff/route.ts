import { NextResponse } from "next/server";
import { authorizeStaffApi } from "@/features/identity/server/management-guard";
import { createStaff, listStaff } from "@/features/identity/server/staff-service";

const text = (value: unknown, max: number, required = false): value is string => typeof value === "string" && value.trim().length <= max && (!required || value.trim().length >= 2);
function validate(value: unknown): value is Record<string,string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const body = value as Record<string,unknown>; const allowed = ["staffIdentifier","displayName","email","phone","jobTitle","status"];
  return Object.keys(body).length === allowed.length && Object.keys(body).every((key)=>allowed.includes(key)) && text(body.staffIdentifier,64,true) && /^[a-zA-Z0-9._-]+$/.test(body.staffIdentifier) && text(body.displayName,120,true) && text(body.email,254) && (body.email === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) && text(body.phone,40) && text(body.jobTitle,120) && (body.status === "active" || body.status === "inactive");
}
export async function GET(request: Request) {
  const branchId = new URL(request.url).searchParams.get("branchId"); const access = await authorizeStaffApi(request,"staff.read",branchId);
  if(access.response)return access.response;
  const search = new URL(request.url).searchParams.get("search") ?? ""; const status = new URL(request.url).searchParams.get("status");
  let staff = await listStaff(search,status);
  if(branchId) staff=staff.filter((item)=>item.branchIds.includes(branchId));
  return NextResponse.json({ staff },{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(request: Request) {
  const access=await authorizeStaffApi(request,"staff.manage"); if(access.response)return access.response;
  let body:unknown;try{body=await request.json()}catch{return NextResponse.json({message:"Submit valid JSON."},{status:400})}
  if(!validate(body))return NextResponse.json({message:"Enter valid staff details. Unexpected fields and malformed values are rejected."},{status:400});
  try{return NextResponse.json({staff:await createStaff(body,access.principal!)},{status:201})}catch{return NextResponse.json({message:"The staff record could not be saved. Check that its internal identifier is unique."},{status:400})}
}
