import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { can } from "@/features/identity/domain/permissions";
import { getRequestPrincipal, isLocalAuthAvailable, isSameOriginRequest, validateCsrf } from "@/features/identity/server/local-auth";
import { getLocalSimulationDataSource } from "@/server/local-simulation";
import { SimulationPaymentConflict, SimulationPaymentNotFound } from "@/data/sqlite/sqlite-simulation-data-source";
import { removeSimulationProof, storeSimulationProof } from "@/data/sqlite/local-simulation-proof-storage";
import { inspectSimulationProof } from "@/features/local-simulation/domain/payment-validation";
import { MAX_SIMULATION_PROOF_BYTES } from "@/features/local-simulation/domain/models";

const fail = (message: string, status = 400) => NextResponse.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Customer uploads a SYNTHETIC proof of payment for their own simulated EFT test order. */
export async function POST(request: Request, { params }: { params: Promise<{ paymentId: string }> }) {
  if (!isLocalAuthAvailable()) return fail("Simulation is unavailable.", 404);
  if (!isSameOriginRequest(request) || !await validateCsrf(request)) return fail("A valid same-origin session is required.", 403);
  const principal = await getRequestPrincipal(request);
  if (!principal) return fail("Sign in is required.", 401);
  if (!can(principal, "simulation.checkout")) return fail("Customer simulation access is not granted.", 403);
  const { paymentId } = await params;
  if (!UUID.test(paymentId)) return fail("Simulated payment not found.", 404);
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_SIMULATION_PROOF_BYTES + 65536) return fail("The proof file must be 5 MiB or smaller.");
  let form: FormData;
  try { form = await request.formData(); } catch { return fail("Submit a valid multipart upload."); }
  if ([...form.keys()].some((key) => key !== "file") || form.getAll("file").length !== 1) return fail("The upload contains unexpected or duplicate fields.");
  const file = form.get("file");
  if (!(file instanceof File)) return fail("Choose a proof file.");
  if (file.size > MAX_SIMULATION_PROOF_BYTES) return fail("The proof file must be 5 MiB or smaller.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let type: ReturnType<typeof inspectSimulationProof>;
  try { type = inspectSimulationProof(bytes); } catch (e) { return fail(e instanceof Error ? e.message : "The file is invalid."); }
  let key: string | undefined;
  try {
    key = await storeSimulationProof(bytes, type.extension);
    const payment = await getLocalSimulationDataSource().submitPaymentProof({
          identityId: principal.identityId, paymentId, storageKey: key, mediaType: type.mime, byteSize: bytes.byteLength,
          sha256: createHash("sha256").update(bytes).digest("hex"),
        });
    return NextResponse.json({ payment }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    // Nothing references the stored bytes if the transaction failed, so remove them.
    if (key) await removeSimulationProof(key);
    if (e instanceof SimulationPaymentNotFound) return fail(e.message, 404);
    if (e instanceof SimulationPaymentConflict) return fail(e.message, 409);
    return fail("The proof could not be saved.", 500);
  }
}
