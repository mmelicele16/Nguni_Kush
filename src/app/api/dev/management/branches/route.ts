import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { NextResponse, connection } from "next/server";
import { getManagementDataSource, isDevelopmentManagementAvailable } from "@/server/management";

export async function GET(request: Request) {await connection();
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return NextResponse.json({ message: "Local development management endpoints are unavailable." }, { status: 404 });
  const includeInactive = new URL(request.url).searchParams.get("includeInactive") === "true";
  try {
    return NextResponse.json({ branches: await getManagementDataSource().listBranches({ includeInactive }) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Could not load local branch records." }, { status: 500 });
  }
}
