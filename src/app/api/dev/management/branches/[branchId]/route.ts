import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getLocalActorLabel } from "@/features/identity/server/local-auth";
import { NextResponse } from "next/server";
import { validateBranchUpdate } from "@/features/management/domain/validation";
import { getManagementDataSource, isDevelopmentManagementAvailable } from "@/server/management";

const unavailable = () => NextResponse.json({ message: "Local development management endpoints are unavailable." }, { status: 404 });

export async function GET(request: Request, { params }: { params: Promise<{ branchId: string }> }) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  try {
    const { branchId } = await params;
    const branch = await getManagementDataSource().getBranch(branchId);
    return branch ? NextResponse.json({ branch }, { headers: { "Cache-Control": "no-store" } }) : NextResponse.json({ message: "Branch not found." }, { status: 404 });
  } catch {
    return NextResponse.json({ message: "Could not load the local branch record." }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ branchId: string }> }) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
  }
  const validation = validateBranchUpdate(body);
  if (!validation.value) return NextResponse.json({ message: "Check the highlighted branch details.", issues: validation.issues }, { status: 400 });
  try {
    const { branchId } = await params;
    const actor = await getLocalActorLabel(request);
    const branch = await getManagementDataSource().updateBranch(branchId, validation.value, actor);
    return branch ? NextResponse.json({ branch }, { headers: { "Cache-Control": "no-store" } }) : NextResponse.json({ message: "Branch not found." }, { status: 404 });
  } catch {
    return NextResponse.json({ message: "Could not save local branch details. Please try again." }, { status: 500 });
  }
}
