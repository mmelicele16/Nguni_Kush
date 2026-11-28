import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getLocalActorLabel } from "@/features/identity/server/local-auth";
import { NextResponse } from "next/server";
import { validateArchiveInput, validateMediaMetadata } from "@/features/content-media/domain/validation";
import { ContentMediaReferenceError, getContentMediaDataSource, isDevelopmentManagementAvailable } from "@/server/content-media";

const unavailable = () => NextResponse.json({ message: "Local development media endpoints are unavailable." }, { status: 404 });
type RouteContext = { params: Promise<{ mediaId: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  try {
    const { mediaId } = await params;
    const media = await getContentMediaDataSource().getMedia(mediaId);
    return media ? NextResponse.json({ media }, { headers: { "Cache-Control": "private, no-store" } }) : NextResponse.json({ message: "Media record not found." }, { status: 404 });
  } catch { return NextResponse.json({ message: "Could not load media details." }, { status: 500 }); }
}

export async function PUT(request: Request, { params }: RouteContext) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 }); }
  const validation = validateMediaMetadata(body);
  if (!validation.value) return NextResponse.json({ message: "Check the media details.", issues: validation.issues }, { status: 400 });
  try {
    const { mediaId } = await params;
    const actor = await getLocalActorLabel(request);
    const media = await getContentMediaDataSource().updateMedia(mediaId, validation.value, actor);
    return media ? NextResponse.json({ media }, { headers: { "Cache-Control": "private, no-store" } }) : NextResponse.json({ message: "Editable media record not found." }, { status: 404 });
  } catch (error) {
    if (error instanceof ContentMediaReferenceError || error instanceof Error && error.message.includes("FOREIGN KEY constraint failed")) return NextResponse.json({ message: error.message }, { status: 400 });
    return NextResponse.json({ message: "Could not update media metadata." }, { status: 500 });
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
    const { mediaId } = await params;
    const actor = await getLocalActorLabel(request);
    const media = await getContentMediaDataSource().setMediaArchived(mediaId, validation.value.archived, actor);
    return media ? NextResponse.json({ media }, { headers: { "Cache-Control": "private, no-store" } }) : NextResponse.json({ message: "Media record not found." }, { status: 404 });
  } catch { return NextResponse.json({ message: "Could not update media archival state." }, { status: 500 }); }
}
