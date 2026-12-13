import { NextResponse } from "next/server";
import { can, hasHeadOfficeScope } from "@/features/identity/domain/permissions";
import { getRequestPrincipal, isLocalAuthAvailable, isSameOriginRequest, validateCsrf } from "@/features/identity/server/local-auth";
import { getLocalSimulationDataSource } from "@/server/local-simulation";
import { SimulationDeliveryConflict, SimulationDeliveryNotFound, SimulationSelfDeliveryDenied } from "@/data/sqlite/sqlite-simulation-data-source";
import { parseAdvanceBody } from "@/features/local-simulation/domain/delivery-validation";

const fail = (message: string, status: number) => NextResponse.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Head office moves a SIMULATED delivery one allowed step forward. Nothing is dispatched,
 * no courier or address exists, no stock moves and no fulfilment record is created.
 */
export async function POST(request: Request, { params }: { params: Promise<{ deliveryId: string }> }) {
  if (!isLocalAuthAvailable()) return fail("Simulation is unavailable.", 404);
  if (!isSameOriginRequest(request) || !await validateCsrf(request)) return fail("A valid same-origin session is required.", 403);
  const principal = await getRequestPrincipal(request);
  if (!principal) return fail("Sign in is required.", 401);
  if (!can(principal, "simulation.delivery.manage") || !hasHeadOfficeScope(principal)) return fail("Simulated delivery management is not granted.", 403);
  const { deliveryId } = await params;
  if (!UUID.test(deliveryId)) return fail("Simulated delivery not found.", 404);
  let body: unknown;
  try { body = await request.json(); } catch { return fail("Submit valid JSON.", 400); }
  const input = parseAdvanceBody(body);
  if (!input) return fail("Provide the delivery version, a target status and a note of up to 200 characters.", 400);
  try {
    const delivery = await getLocalSimulationDataSource().advanceDelivery({ actorIdentityId: principal.identityId, deliveryId, ...input });
    return NextResponse.json({ delivery }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    if (e instanceof SimulationDeliveryNotFound) return fail(e.message, 404);
    if (e instanceof SimulationSelfDeliveryDenied) return fail(e.message, 403);
    if (e instanceof SimulationDeliveryConflict) return fail(e.message, 409);
    return fail("The delivery update could not be recorded.", 500);
  }
}
