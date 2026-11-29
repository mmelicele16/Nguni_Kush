import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getLocalActorLabel } from "@/features/identity/server/local-auth";
import { NextResponse } from "next/server";
import { mediaProvenanceValues, mediaReviewValues } from "@/features/content-media/domain/validation";
import { getContentMediaDataSource, isDevelopmentManagementAvailable, MediaUploadRequestError, uploadDevelopmentMedia } from "@/server/content-media";
import type { ContentScope, MediaProvenance, MediaReviewStatus } from "@/features/content-media/domain/models";
import { MAX_IMAGE_BYTES } from "@/features/content-media/domain/image-validation";
import { getRequestPrincipal } from "@/features/identity/server/local-auth";
import { hasHeadOfficeScope } from "@/features/identity/domain/permissions";

const unavailable = () => NextResponse.json({ message: "Local development media endpoints are unavailable." }, { status: 404 });

export async function GET(request: Request) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  const query = new URL(request.url).searchParams;
  const rawScope = query.get("scope");
  const scope: ContentScope | undefined = rawScope === "organization" || rawScope === "branch" ? rawScope : undefined;
  const rawProvenance = query.get("provenance");
  const rawStatus = query.get("reviewStatus");
  if (rawScope && !scope) return NextResponse.json({ message: "Choose organisation or branch scope." }, { status: 400 });
  if (rawProvenance && !mediaProvenanceValues.includes(rawProvenance as MediaProvenance)) return NextResponse.json({ message: "Choose a supported provenance filter." }, { status: 400 });
  if (rawStatus && !mediaReviewValues.includes(rawStatus as MediaReviewStatus)) return NextResponse.json({ message: "Choose a supported review filter." }, { status: 400 });
  try {
    const principal=await getRequestPrincipal(request);
    return NextResponse.json({ media: await getContentMediaDataSource().listMedia({
      search: query.get("search") ?? undefined,
      scope,
      branchId: query.get("branchId") ?? undefined,
      provenance: rawProvenance as MediaProvenance | null ?? undefined,
      reviewStatus: rawStatus as MediaReviewStatus | null ?? undefined,
      includeArchived: query.get("includeArchived") === "true",
      collectionId: query.get("collectionId") ?? undefined,
    }), collections: principal&&hasHeadOfficeScope(principal)?await getContentMediaDataSource().listCollections(true):[], qualitySettings: principal&&hasHeadOfficeScope(principal)?await getContentMediaDataSource().getQualitySettings():null, reviewers: principal&&hasHeadOfficeScope(principal)?await getContentMediaDataSource().listMediaReviewers():[] }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return NextResponse.json({ message: "Could not load local media records." }, { status: 500 }); }
}

export async function POST(request: Request) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_IMAGE_BYTES + 64 * 1024) return NextResponse.json({ message: "Upload request exceeds the 10 MiB image limit." }, { status: 413 });
  let form: FormData;
  try { form = await request.formData(); }
  catch { return NextResponse.json({ message: "Upload must use a valid multipart form." }, { status: 400 }); }
  try {
    const actor = await getLocalActorLabel(request);
    const media = await uploadDevelopmentMedia(form, actor);
    return NextResponse.json({ media }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof MediaUploadRequestError) return NextResponse.json({ message: error.message, field: error.field }, { status: error.status });
    if (error instanceof Error && (error.message.includes("FOREIGN KEY constraint failed") || error.message.includes("Choose an existing") || error.message.includes("same organisation"))) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    return NextResponse.json({ message: "Could not save the local image. No media record was created." }, { status: 500 });
  }
}
