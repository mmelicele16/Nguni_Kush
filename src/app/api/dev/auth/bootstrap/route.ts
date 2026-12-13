import { NextResponse } from "next/server";
import { bootstrapLocalAdministrator, isBootstrapAvailable, isSameOriginRequest } from "@/features/identity/server/local-auth";

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") return NextResponse.json({ message: "Local authentication is unavailable." }, { status: 404 });
  if (!isSameOriginRequest(request)) return NextResponse.json({ message: "Same-origin setup is required." }, { status: 403 });
  if (!await isBootstrapAvailable()) return NextResponse.json({ message: "Initial setup is already complete." }, { status: 409 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ message: "Submit valid JSON." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "Submit setup details as an object." }, { status: 400 });
  const value = body as Record<string, unknown>;
  if (Object.keys(value).some((key) => !["username", "displayName", "password"].includes(key)) || Object.keys(value).length !== 3 || Object.values(value).some((entry) => typeof entry !== "string")) return NextResponse.json({ message: "Provide username, display name and password as text." }, { status: 400 });
  try {
    const created = await bootstrapLocalAdministrator({ username: value.username as string, displayName: value.displayName as string, password: value.password as string });
    return created ? NextResponse.json({ message: "Local administrator created. Sign in with those details." }, { status: 201 }) : NextResponse.json({ message: "Initial setup is already complete." }, { status: 409 });
  } catch (error) { return NextResponse.json({ message: error instanceof Error ? error.message : "Setup could not be completed." }, { status: 400 }); }
}
