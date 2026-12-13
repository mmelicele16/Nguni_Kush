import { isLocalRuntimeEnabled } from "@/server/runtime-mode";
import { NextResponse, connection } from "next/server";
import { isBootstrapAvailable } from "@/features/identity/server/local-auth";

export async function GET() {await connection();
  return NextResponse.json({ available: isLocalRuntimeEnabled(), bootstrapRequired: await isBootstrapAvailable() }, { headers: { "Cache-Control": "no-store" } });
}
