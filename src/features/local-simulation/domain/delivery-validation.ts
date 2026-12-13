import type { SimulationDeliveryMethod, SimulationDeliveryStatus } from "./models";

const STATUSES: readonly SimulationDeliveryStatus[] = ["dispatched", "out_for_delivery", "delivered", "delivery_failed", "ready_for_collection", "collected"];

export function parseDeliveryMethod(value: unknown): SimulationDeliveryMethod | null {
  return value === "courier" || value === "collection" ? value : null;
}

export type AdvanceInput = { expectedVersion: number; toStatus: SimulationDeliveryStatus; note: string };

/** Strict shape validation for a head-office delivery step. Returns null for any malformed body. */
export function parseAdvanceBody(body: unknown): AdvanceInput | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const value = body as Record<string, unknown>;
  if (Object.keys(value).sort().join(",") !== "expectedVersion,note,toStatus") return null;
  const { expectedVersion, toStatus, note } = value;
  if (typeof expectedVersion !== "number" || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) return null;
  if (typeof toStatus !== "string" || !(STATUSES as readonly string[]).includes(toStatus)) return null;
  if (typeof note !== "string" || note.length > 200) return null;
  return { expectedVersion, toStatus: toStatus as SimulationDeliveryStatus, note: note.trim() };
}
