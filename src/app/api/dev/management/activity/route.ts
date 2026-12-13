import { isLocalRuntimeEnabled } from "@/server/runtime-mode";
import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { NextResponse, connection } from "next/server";
import { getManagementDataSource } from "@/server/management";

export async function GET(request: Request) {await connection();
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isLocalRuntimeEnabled()) return NextResponse.json({ message: "Local development management endpoints are unavailable." }, { status: 404 });
  try {
    const events = await getManagementDataSource().listActivity();
    const branchId = new URL(request.url).searchParams.get("branchId");
    return NextResponse.json({ events: branchId ? events.filter((event) => event.scope === "branch" && event.targetId === branchId) : events }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Could not load local activity history." }, { status: 500 });
  }
}
