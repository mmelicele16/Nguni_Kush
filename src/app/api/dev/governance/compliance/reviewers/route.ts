import { NextResponse } from "next/server";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { authorizeCompliance } from "@/server/compliance";
export async function GET(request:Request){const a=await authorizeCompliance(request,"compliance.review",null,"__organization__");if(a.response)return a.response;const reviewers=getDevelopmentDatabase().prepare("SELECT DISTINCT i.id,COALESCE(NULLIF(i.display_name,''),i.username) AS display_name,i.username FROM local_identities i JOIN identity_role_assignments a ON a.identity_id=i.id WHERE i.status='active' AND a.role_id IN ('head-office-reviewer','head-office-administrator','system-administrator') ORDER BY display_name").all();return NextResponse.json({reviewers},{headers:{"Cache-Control":"no-store"}});}
