import { NextResponse } from "next/server";
import { can, hasHeadOfficeScope } from "@/features/identity/domain/permissions";
import { getRequestPrincipal, isLocalAuthAvailable, isSameOriginRequest, validateCsrf } from "@/features/identity/server/local-auth";
import { getManagementDataSource } from "@/server/management";
import { getInventoryDataSource } from "@/server/inventory";

function scoped(principal: Awaited<ReturnType<typeof getRequestPrincipal>>, branchId: string | null): boolean {
  if (!principal) return false;
  if (branchId) return hasHeadOfficeScope(principal) || principal.branchIds.includes(branchId);
  return hasHeadOfficeScope(principal);
}
function error(message: string, status: number) { return NextResponse.json({ message }, { status, headers: { "Cache-Control": "no-store" } }); }

export async function GET(request: Request) {
  if (!isLocalAuthAvailable()) return error("Local inventory is unavailable.", 404);
  const principal = await getRequestPrincipal(request);
  if (!principal) return error("Sign in is required.", 401);
  if (!can(principal, "inventory.read")) return error("Inventory access is not granted.", 403);
  const branchId = new URL(request.url).searchParams.get("branchId");
  if (!scoped(principal, branchId)) return error("This inventory scope is not assigned to this account.", 403);
  if (branchId && !(await getManagementDataSource().getBranch(branchId))) return error("Choose an existing development branch.", 400);
  return NextResponse.json({ records: await getInventoryDataSource().list(branchId ?? undefined), movements: await getInventoryDataSource().movements(branchId ?? undefined), branchId }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!isLocalAuthAvailable()) return error("Local inventory is unavailable.", 404);
  if (!isSameOriginRequest(request) || !await validateCsrf(request)) return error("A valid same-origin session is required.", 403);
  const principal = await getRequestPrincipal(request);
  if (!principal) return error("Sign in is required.", 401);
  if (!can(principal, "inventory.manage")) return error("Inventory management is not granted.", 403);
  let body: unknown;
  try { body = await request.json(); } catch { return error("Submit valid JSON.", 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return error("Submit an inventory action object.", 400);
  const value = body as Record<string, unknown>;
  if (value.action === "threshold") {
    if (Object.keys(value).sort().join(",") !== "action,branchId,itemId,threshold" || typeof value.branchId !== "string" || typeof value.itemId !== "string" || !Number.isSafeInteger(value.threshold) || Number(value.threshold) < 0 || Number(value.threshold) > 100000) return error("Provide an item, branch and whole-number threshold from 0 to 100000.", 400);
    if (!scoped(principal, value.branchId)) return error("This branch is outside your assigned access.", 403);
    try { return NextResponse.json({ record: await getInventoryDataSource().setThreshold(value.itemId, value.branchId, Number(value.threshold), principal.identityId) }); }
    catch (caught) { return error(caught instanceof Error ? caught.message : "Could not save threshold.", 400); }
  }
  if (value.action !== "movement" || typeof value.branchId !== "string" || typeof value.itemId !== "string" || !["receipt", "adjustment", "count_reconciliation"].includes(String(value.kind)) || typeof value.reason !== "string" || value.reason.trim().length < 3 || value.reason.length > 240) return error("Provide an item, branch, valid movement and reason.", 400);
  if (value.kind === "count_reconciliation") {
    if (Object.keys(value).sort().join(",") !== "action,branchId,countedQuantity,itemId,kind,reason" || !Number.isSafeInteger(value.countedQuantity) || Number(value.countedQuantity) < 0 || Number(value.countedQuantity) > 100000) return error("Provide a counted whole quantity from 0 to 100000 and a reason.", 400);
    if (!scoped(principal, value.branchId)) return error("This branch is outside your assigned access.", 403);
    if (!(await getManagementDataSource().getBranch(value.branchId))) return error("Choose an existing development branch.", 400);
    try { return NextResponse.json({ movement: await getInventoryDataSource().reconcileCount({ itemId: value.itemId, branchId: value.branchId, countedQuantity: Number(value.countedQuantity), reason: value.reason.trim(), actorId: principal.identityId, actorLabel: principal.displayName }) }, { status: 201 }); }
    catch (caught) { return error(caught instanceof Error ? caught.message : "Could not reconcile count.", 400); }
  }
  if (Object.keys(value).sort().join(",") !== "action,branchId,delta,itemId,kind,reason" || !Number.isSafeInteger(value.delta) || Number(value.delta) === 0 || Math.abs(Number(value.delta)) > 100000) return error("Provide a non-zero whole quantity change from -100000 to 100000.", 400);
  if (value.kind === "receipt" && Number(value.delta) < 0) return error("A receipt quantity must be positive.", 400);
  if (!scoped(principal, value.branchId)) return error("This branch is outside your assigned access.", 403);
  if (!(await getManagementDataSource().getBranch(value.branchId))) return error("Choose an existing development branch.", 400);
  try { return NextResponse.json({ movement: await getInventoryDataSource().record({ itemId: value.itemId, branchId: value.branchId, kind: value.kind as "receipt" | "adjustment", delta: Number(value.delta), reason: value.reason.trim(), actorId: principal.identityId, actorLabel: principal.displayName }) }, { status: 201 }); }
  catch (caught) { return error(caught instanceof Error ? caught.message : "Could not record movement.", 400); }
}
