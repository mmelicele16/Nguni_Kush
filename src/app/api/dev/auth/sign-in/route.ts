import { NextResponse } from "next/server";
import { authenticate, getDefaultWorkspacePath, isLocalAuthAvailable, isSameOriginRequest, localAuthCookies, requestProtocol } from "@/features/identity/server/local-auth";

export async function POST(request: Request) {
  if (!isLocalAuthAvailable()) return NextResponse.json({ message: "Local authentication is unavailable." }, { status: 404 });
  if (!isSameOriginRequest(request)) return NextResponse.json({ message: "Same-origin sign-in is required." }, { status: 403 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ message: "Submit valid JSON." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "Submit sign-in details as an object." }, { status: 400 });
  const value = body as Record<string, unknown>;
  if (Object.keys(value).length !== 2 || !Object.hasOwn(value, "username") || !Object.hasOwn(value, "password") || typeof value.username !== "string" || typeof value.password !== "string") return NextResponse.json({ message: "Provide username and password as text." }, { status: 400 });
  if (value.username.trim().length < 3 || value.username.length > 64 || value.password.length < 1 || value.password.length > 256) return NextResponse.json({ message: "Enter a username and password within the supported length." }, { status: 400 });
  const remote = `local:${value.username.trim().toLocaleLowerCase().slice(0,100)}`;
  const result = await authenticate(value.username, value.password, remote);
  if (!result) return NextResponse.json({ message: "The sign-in details were not accepted." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const secure = requestProtocol(request) === "https" ? "; Secure" : "";
  const response = NextResponse.json({ identity: { username: result.identity.username, displayName: result.identity.display_name }, defaultPath: await getDefaultWorkspacePath(result.identity.id) }, { headers: { "Cache-Control": "no-store" } });
  response.headers.append("Set-Cookie", `${localAuthCookies.session}=${result.session.token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${localAuthCookies.maxAge}${secure}`);
  response.headers.append("Set-Cookie", `${localAuthCookies.csrf}=${result.session.csrf}; Path=/; SameSite=Strict; Max-Age=${localAuthCookies.maxAge}${secure}`);
  return response;
}
