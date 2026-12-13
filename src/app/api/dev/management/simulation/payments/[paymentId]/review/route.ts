import { NextResponse } from "next/server";
import { can, hasHeadOfficeScope } from "@/features/identity/domain/permissions";
import { getRequestPrincipal, isLocalAuthAvailable, isSameOriginRequest, validateCsrf } from "@/features/identity/server/local-auth";
import { getLocalSimulationDataSource } from "@/server/local-simulation";
import { SimulationPaymentConflict, SimulationPaymentNotFound, SimulationSelfReviewDenied } from "@/data/sqlite/sqlite-simulation-data-source";
import { parseReviewBody } from "@/features/local-simulation/domain/payment-validation";

const fail = (message: string, status: number) => NextResponse.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Head-office reviewer marks a SYNTHETIC proof as matching (verified) or not (rejected).
 * This records a simulation decision only: it does not capture funds, accept the order,
 * move stock or start fulfilment. The regulated paymentProcessing gate is not consulted
 * because nothing here processes a payment.
 */
export async function POST(request: Request, { params }: { params: Promise<{ paymentId: string }> }) {
  if (!isLocalAuthAvailable()) return fail("Simulation is unavailable.", 404);
  if (!isSameOriginRequest(request) || !await validateCsrf(request)) return fail("A valid same-origin session is required.", 403);
  const principal = await getRequestPrincipal(request);
  if (!principal) return fail("Sign in is required.", 401);
  if (!can(principal, "simulation.payments.review") || !hasHeadOfficeScope(principal)) return fail("Simulated payment review is not granted.", 403);
  const { paymentId } = await params;
  if (!UUID.test(paymentId)) return fail("Simulated payment not found.", 404);
  let body: unknown;
  try { body = await request.json(); } catch { return fail("Submit valid JSON.", 400); }
  const input = parseReviewBody(body);
  if (!input) return fail("Provide a decision (verified or rejected), the payment version, and a reason of 3–500 characters when rejecting.", 400);
  try {
    const payment = await getLocalSimulationDataSource().reviewPayment({ reviewerIdentityId: principal.identityId, paymentId, ...input });
    return NextResponse.json({ payment }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    if (e instanceof SimulationPaymentNotFound) return fail(e.message, 404);
    if (e instanceof SimulationSelfReviewDenied) return fail(e.message, 403);
    if (e instanceof SimulationPaymentConflict) return fail(e.message, 409);
    return fail("The review could not be recorded.", 500);
  }
}
