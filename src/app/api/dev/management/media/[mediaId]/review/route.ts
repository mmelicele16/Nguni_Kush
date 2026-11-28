import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getLocalActorLabel } from "@/features/identity/server/local-auth";
import { NextResponse } from "next/server";
import { validateMediaReview } from "@/features/content-media/domain/validation";
import { getContentMediaDataSource, isDevelopmentManagementAvailable } from "@/server/content-media";

const unavailable = () => NextResponse.json({ message: "Local development media endpoints are unavailable." }, { status: 404 });
type RouteContext = { params: Promise<{ mediaId: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 }); }
  const validation = validateMediaReview(body);
  if (!validation.value) return NextResponse.json({ message: "Check the internal review fields.", issues: validation.issues }, { status: 400 });
  try {
    const { mediaId } = await params;
    const actor = await getLocalActorLabel(request);
    const media = await getContentMediaDataSource().reviewMedia(mediaId, validation.value, actor);
    return media ? NextResponse.json({ media }, { headers: { "Cache-Control": "private, no-store" } }) : NextResponse.json({ message: "Reviewable media record not found." }, { status: 404 });
  } catch { return NextResponse.json({ message: "Could not save the internal media review." }, { status: 500 }); }
}
