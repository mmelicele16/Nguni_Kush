import { NextResponse } from "next/server";
import { isBootstrapAvailable } from "@/features/identity/server/local-auth";

export async function GET() {
  return NextResponse.json({ available: process.env.NODE_ENV === "development", bootstrapRequired: isBootstrapAvailable() }, { headers: { "Cache-Control": "no-store" } });
}
