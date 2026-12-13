import { NextResponse } from "next/server";
import { getDevelopmentDatabase, seedDevelopmentDatabase, seedHeroCarouselFixtures, seedSyntheticCatalogue } from "@/data/sqlite/sqlite-core.mjs";
import { getRequestPrincipal, isLocalAuthAvailable, validateCsrf } from "@/features/identity/server/local-auth";

export async function POST(request: Request) {
  if (!isLocalAuthAvailable()) return NextResponse.json({ message: "Local administration is unavailable." }, { status: 404 });
  if (!await validateCsrf(request)) return NextResponse.json({ message: "The local security token is missing or invalid. Refresh and retry." }, { status: 403 });
  const principal = await getRequestPrincipal(request);
  if (!principal) return NextResponse.json({ message: "Sign in is required." }, { status: 401 });
  if (!principal.roleIds.includes("system-administrator")) return NextResponse.json({ message: "Only the local system administrator may verify development fixtures." }, { status: 403 });

  try {
    const database = getDevelopmentDatabase();
    const mediaPath = process.env.NGUNI_KUSH_MEDIA_PATH;
    await seedDevelopmentDatabase(database);
    await seedHeroCarouselFixtures(database, mediaPath);
    await seedSyntheticCatalogue(database, mediaPath);
    await database.prepare("INSERT INTO access_audit_events(actor_identity_id,action,occurred_at,details_json) VALUES(?,?,?,?)")
            .run(principal.identityId, "local.development_fixtures_verified", new Date().toISOString(), JSON.stringify({ operation: "idempotent_seed", protectedDataReset: false }));
    return NextResponse.json({ message: "Development fixtures checked. Existing edits and local test records were preserved." }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Development fixtures could not be checked. Existing local records were not intentionally cleared." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
