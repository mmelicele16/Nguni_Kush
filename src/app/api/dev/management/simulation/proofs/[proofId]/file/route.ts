import { NextResponse } from "next/server";
import { can, hasHeadOfficeScope } from "@/features/identity/domain/permissions";
import { getRequestPrincipal, isLocalAuthAvailable } from "@/features/identity/server/local-auth";
import { getLocalSimulationDataSource } from "@/server/local-simulation";
import { isSafeSimulationProofKey, readSimulationProof } from "@/data/sqlite/local-simulation-proof-storage";

const fail = (message: string, status: number) => NextResponse.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXTENSION: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Streams a synthetic proof file to an authorized head-office reviewer only. */
export async function GET(request: Request, { params }: { params: Promise<{ proofId: string }> }) {
  if (!isLocalAuthAvailable()) return fail("Simulation is unavailable.", 404);
  const principal = await getRequestPrincipal(request);
  if (!principal) return fail("Sign in is required.", 401);
  if (!can(principal, "simulation.payments.review") || !hasHeadOfficeScope(principal)) return fail("Simulated payment review is not granted.", 403);
  const { proofId } = await params;
  if (!UUID.test(proofId)) return fail("Proof not found.", 404);
  const found = await getLocalSimulationDataSource().getProofForReview(proofId);
  if (!found) return fail("Proof not found.", 404);
  if (!isSafeSimulationProofKey(found.storageKey) || !EXTENSION[found.proof.mediaType]) return fail("Proof file reference is invalid.", 500);
  try {
    const bytes = await readSimulationProof(found.storageKey);
    const body = new Uint8Array(bytes.byteLength);
    body.set(bytes);
    const inline = new URL(request.url).searchParams.get("preview") === "1";
    const headers: Record<string, string> = {
      "Content-Type": found.proof.mediaType,
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="simulation-proof-${proofId.slice(0, 8)}.${EXTENSION[found.proof.mediaType]}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    };
    if (!(inline && found.proof.mediaType === "application/pdf")) headers["Content-Security-Policy"] = "default-src 'none'; script-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'";
    return new Response(body, { headers });
  } catch {
    return fail("Proof file is unavailable.", 404);
  }
}
