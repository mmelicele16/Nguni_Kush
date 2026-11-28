import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getLocalActorLabel } from "@/features/identity/server/local-auth";
import { NextResponse } from "next/server";
import { validateArchiveInput, validateCategoryInput } from "@/features/content-media/domain/validation";
import { getContentMediaDataSource, isDevelopmentManagementAvailable } from "@/server/content-media";

const unavailable = () => NextResponse.json({ message: "Local development content endpoints are unavailable." }, { status: 404 });
type RouteContext = { params: Promise<{ categoryId: string }> };

export async function PUT(request: Request, { params }: RouteContext) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 }); }
  const validation = validateCategoryInput(body);
  if (!validation.value) return NextResponse.json({ message: "Check the category name.", issues: validation.issues }, { status: 400 });
  try {
    const { categoryId } = await params;
    const actor = await getLocalActorLabel(request);
    const category = await getContentMediaDataSource().updateCategory(categoryId, validation.value, actor);
    return category ? NextResponse.json({ category }, { headers: { "Cache-Control": "private, no-store" } }) : NextResponse.json({ message: "Category not found." }, { status: 404 });
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) return NextResponse.json({ message: "A category with that name already exists." }, { status: 409 });
    return NextResponse.json({ message: error instanceof Error ? error.message : "Could not update the category." }, { status: 400 });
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
  if (!validation.value) return NextResponse.json({ message: "Check the category action.", issues: validation.issues }, { status: 400 });
  try {
    const { categoryId } = await params;
    const actor = await getLocalActorLabel(request);
    const category = await getContentMediaDataSource().setCategoryArchived(categoryId, validation.value.archived, actor);
    return category ? NextResponse.json({ category }, { headers: { "Cache-Control": "private, no-store" } }) : NextResponse.json({ message: "Category not found." }, { status: 404 });
  } catch { return NextResponse.json({ message: "Could not update the category." }, { status: 500 }); }
}
