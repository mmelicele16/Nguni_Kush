import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { getLocalActorLabel } from "@/features/identity/server/local-auth";
import { NextResponse } from "next/server";
import { validateCategoryInput } from "@/features/content-media/domain/validation";
import { getContentMediaDataSource, isDevelopmentManagementAvailable } from "@/server/content-media";

const unavailable = () => NextResponse.json({ message: "Local development content endpoints are unavailable." }, { status: 404 });

export async function GET(request: Request) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  try {
    return NextResponse.json({ categories: await getContentMediaDataSource().listCategories(new URL(request.url).searchParams.get("includeArchived") === "true") }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ message: "Could not load internal categories." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 }); }
  const validation = validateCategoryInput(body);
  if (!validation.value) return NextResponse.json({ message: "Check the category name.", issues: validation.issues }, { status: 400 });
  try {
    const actor = await getLocalActorLabel(request);
    return NextResponse.json({ category: await getContentMediaDataSource().createCategory(validation.value, actor) }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) return NextResponse.json({ message: "A category with that name already exists." }, { status: 409 });
    return NextResponse.json({ message: "Could not create the category." }, { status: 500 });
  }
}
