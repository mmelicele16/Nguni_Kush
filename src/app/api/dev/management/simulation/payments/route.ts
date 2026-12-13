import { NextResponse, connection } from "next/server";
import { can, hasHeadOfficeScope } from "@/features/identity/domain/permissions";
import { getRequestPrincipal, isLocalAuthAvailable } from "@/features/identity/server/local-auth";
import { getLocalSimulationDataSource } from "@/server/local-simulation";

/** Head-office list of simulated EFT payments (status and proof metadata only; no file bytes). */
export async function GET(request: Request) {await connection();
  const headers = { "Cache-Control": "private, no-store" };
  if (!isLocalAuthAvailable()) return NextResponse.json({ message: "Simulation reports are unavailable." }, { status: 404, headers });
  const principal = await getRequestPrincipal(request);
  if (!principal) return NextResponse.json({ message: "Sign in is required." }, { status: 401, headers });
  if (!can(principal, "simulation.orders.read") || !hasHeadOfficeScope(principal)) return NextResponse.json({ message: "Head-office simulation payment access is not granted." }, { status: 403, headers });
  return NextResponse.json({ payments: await getLocalSimulationDataSource().listManagementPayments() }, { headers });
}
