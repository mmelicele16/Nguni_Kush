import { NextResponse, connection } from "next/server";
import { getLocalAccountProfile, getRequestPrincipal, isLocalAuthAvailable } from "@/features/identity/server/local-auth";

export async function GET(request: Request) {await connection();
  if (!isLocalAuthAvailable()) return NextResponse.json({ message: "Local account profiles are unavailable." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  const principal = await getRequestPrincipal(request);
  if (!principal) return NextResponse.json({ authenticated: false }, { headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ authenticated: true, profile: await getLocalAccountProfile(principal) }, { headers: { "Cache-Control": "no-store" } });
}
