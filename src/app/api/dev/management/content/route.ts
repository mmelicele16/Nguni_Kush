import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getLocalActorLabel } from "@/features/identity/server/local-auth";
import { NextResponse } from "next/server";
import { validateContentInput } from "@/features/content-media/domain/validation";
import { ContentMediaReferenceError, getContentMediaDataSource, isDevelopmentManagementAvailable } from "@/server/content-media";

const unavailable = () => NextResponse.json({ message: "Local development content endpoints are unavailable." }, { status: 404 });

export async function GET(request: Request) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  const query = new URL(request.url).searchParams;
  const scope = query.get("scope");
  const contentScope = scope === "organization" || scope === "branch" ? scope : undefined;
  try {
    return NextResponse.json({ records: await getContentMediaDataSource().listContent({
      search: query.get("search") ?? undefined,
      scope: contentScope,
      branchId: query.get("branchId") ?? undefined,
      categoryId: query.get("categoryId") ?? undefined,
      tag: query.get("tag") ?? undefined,
      includeArchived: query.get("includeArchived") === "true",
    }) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ message: "Could not load internal content." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 }); }
  const validation = validateContentInput(body);
  if (!validation.value) return NextResponse.json({ message: "Check the internal content fields.", issues: validation.issues }, { status: 400 });
  try {
    const actor = await getLocalActorLabel(request);
    return NextResponse.json({ record: await getContentMediaDataSource().createContent(validation.value, actor) }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ContentMediaReferenceError) return NextResponse.json({ message: error.message }, { status: 400 });
    if (isUniqueConstraint(error)) return NextResponse.json({ message: "That category or tag value is already in use." }, { status: 409 });
    return NextResponse.json({ message: "Could not save internal content." }, { status: 500 });
  }
}

function isUniqueConstraint(error: unknown): boolean { return error instanceof Error && error.message.includes("UNIQUE constraint failed"); }
