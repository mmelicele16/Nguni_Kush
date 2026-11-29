import { NextResponse } from "next/server";
import { can } from "@/features/identity/domain/permissions";
import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getLocalActorLabel, getRequestPrincipal } from "@/features/identity/server/local-auth";
import { getContentMediaDataSource, isDevelopmentManagementAvailable } from "@/server/content-media";

type RouteContext = { params: Promise<{ mediaId: string }> };
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

export async function POST(request: Request, { params }: RouteContext) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return NextResponse.json({ message: "Local development media endpoints are unavailable." }, { status: 404 });
  const principal = await getRequestPrincipal(request);
  if (!principal) return NextResponse.json({ message: "Sign in is required." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 }); }
  if (!object(body) || typeof body.action !== "string") return NextResponse.json({ message: "Expected a review action." }, { status: 400 });
  const action = body.action;
  const allowed = action === "assign" ? ["action", "reviewerId"] : action === "submit" ? ["action"] : ["action", "note"];
  if (!["assign", "submit", "changes_requested", "approved_internal", "rejected"].includes(action) || Object.keys(body).some(key => !allowed.includes(key))) return NextResponse.json({ message: "Unknown review action or unexpected field." }, { status: 400 });
  if (["assign", "submit"].includes(action) && !can(principal, "media.manage")) return NextResponse.json({ message: "Media management permission is required for assignment or submission." }, { status: 403 });
  if (action === "assign" && (typeof body.reviewerId !== "string" || !body.reviewerId.trim())) return NextResponse.json({ message: "Select an assigned reviewer." }, { status: 400 });
  if (["changes_requested", "approved_internal", "rejected"].includes(action) && (typeof body.note !== "string" || body.note.length > 2000)) return NextResponse.json({ message: "Include a review note of at most 2,000 characters." }, { status: 400 });
  try {
    const { mediaId } = await params;
    const source = getContentMediaDataSource();
    const label = await getLocalActorLabel(request);
    const media = action === "assign"
      ? await source.assignMediaReviewer(mediaId, body.reviewerId as string, principal.identityId, label)
      : action === "submit"
        ? await source.submitMediaForReview(mediaId, principal.identityId, label)
        : await source.decideMediaReview(mediaId, action as "changes_requested" | "approved_internal" | "rejected", body.note as string, principal.identityId, label);
    return media ? NextResponse.json({ media }, { headers: { "Cache-Control": "private, no-store" } }) : NextResponse.json({ message: "Media item is not in a reviewable state." }, { status: 409 });
  } catch (error) {
    if (error instanceof Error && error.name === "ContentMediaReferenceError") return NextResponse.json({ message: error.message }, { status: 409 });
    return NextResponse.json({ message: "Could not update the internal review." }, { status: 500 });
  }
}
