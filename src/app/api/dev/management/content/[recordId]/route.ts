import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getLocalActorLabel } from "@/features/identity/server/local-auth";
import { NextResponse } from "next/server";
import { validateArchiveInput, validateContentInput } from "@/features/content-media/domain/validation";
import { ContentMediaReferenceError, getContentMediaDataSource, isDevelopmentManagementAvailable } from "@/server/content-media";

const unavailable = () => NextResponse.json({ message: "Local development content endpoints are unavailable." }, { status: 404 });
type RouteContext = { params: Promise<{ recordId: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  try {
    const { recordId } = await params;
    const record = await getContentMediaDataSource().getContent(recordId);
    return record ? NextResponse.json({ record }, { headers: { "Cache-Control": "private, no-store" } }) : NextResponse.json({ message: "Internal record not found." }, { status: 404 });
  } catch { return NextResponse.json({ message: "Could not load the internal record." }, { status: 500 }); }
}

export async function PUT(request: Request, { params }: RouteContext) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 }); }
  const validation = validateContentInput(body);
  if (!validation.value) return NextResponse.json({ message: "Check the internal content fields.", issues: validation.issues }, { status: 400 });
  try {
    const { recordId } = await params;
    const actor = await getLocalActorLabel(request);
    const record = await getContentMediaDataSource().updateContent(recordId, validation.value, actor);
    return record ? NextResponse.json({ record }, { headers: { "Cache-Control": "private, no-store" } }) : NextResponse.json({ message: "Editable internal record not found." }, { status: 404 });
  } catch (error) {
    if (error instanceof ContentMediaReferenceError) return NextResponse.json({ message: error.message }, { status: 400 });
    return NextResponse.json({ message: "Could not save internal content." }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 }); }
  const validation = validateArchiveInput(body);
  if (!validation.value) return NextResponse.json({ message: "Check the archive action.", issues: validation.issues }, { status: 400 });
  try {
    const { recordId } = await params;
    const actor = await getLocalActorLabel(request);
    const record = await getContentMediaDataSource().setContentArchived(recordId, validation.value.archived, actor);
    return record ? NextResponse.json({ record }, { headers: { "Cache-Control": "private, no-store" } }) : NextResponse.json({ message: "Internal record not found." }, { status: 404 });
  } catch { return NextResponse.json({ message: "Could not update the internal record." }, { status: 500 }); }
}
