import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getLocalActorLabel } from "@/features/identity/server/local-auth";
import { NextResponse } from "next/server";
import { validateOrganizationUpdate } from "@/features/management/domain/validation";
import { getManagementDataSource, isDevelopmentManagementAvailable } from "@/server/management";

const unavailable = () => NextResponse.json({ message: "Local development management endpoints are unavailable." }, { status: 404 });

export async function GET(request: Request) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  try {
    return NextResponse.json({ organization: await getManagementDataSource().getOrganization() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Could not load local organisation settings." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
  }
  const validation = validateOrganizationUpdate(body);
  if (!validation.value) return NextResponse.json({ message: "Check the highlighted organisation details.", issues: validation.issues }, { status: 400 });
  try {
    const actor = await getLocalActorLabel(request);
    return NextResponse.json({ organization: await getManagementDataSource().updateOrganization(validation.value, actor) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Could not save local organisation settings. Please try again." }, { status: 500 });
  }
}
