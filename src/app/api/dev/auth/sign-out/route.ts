import { NextResponse } from "next/server";
import { invalidateSession, isLocalAuthAvailable, localAuthCookies, validateCsrf } from "@/features/identity/server/local-auth";

export async function POST(request: Request) {
  if (!isLocalAuthAvailable()) return NextResponse.json({ message: "Local authentication is unavailable." }, { status: 404 });
  if (!await validateCsrf(request)) return NextResponse.json({ message: "The local security token is missing or invalid." }, { status: 403 });
  await invalidateSession(request);
  const response = NextResponse.json({ signedOut: true });
  response.headers.append("Set-Cookie", `${localAuthCookies.session}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
  response.headers.append("Set-Cookie", `${localAuthCookies.csrf}=; Path=/; SameSite=Strict; Max-Age=0`);
  return response;
}
