import { authorizeManagementApi } from "@/features/identity/server/management-guard";
import { NextResponse } from "next/server";
import { getDevelopmentMediaFile, isDevelopmentManagementAvailable } from "@/server/content-media";

const unavailable = () => NextResponse.json({ message: "Local development media files are unavailable." }, { status: 404 });
type RouteContext = { params: Promise<{ mediaId: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  const denied = await authorizeManagementApi(request);
  if (denied) return denied;
  if (!isDevelopmentManagementAvailable()) return unavailable();
  try {
    const { mediaId } = await params;
    const { media, bytes } = await getDevelopmentMediaFile(mediaId);
    if (!media) return NextResponse.json({ message: "Media file not found." }, { status: 404 });
    if (!bytes) return NextResponse.json({ message: "The local media file is missing." }, { status: 404 });
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": media.mimeType,
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": `inline; filename="nguni-media.${media.mimeType === "image/jpeg" ? "jpg" : media.mimeType.slice(6)}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch { return NextResponse.json({ message: "Could not read the local media file." }, { status: 500 }); }
}
