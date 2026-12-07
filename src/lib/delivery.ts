import { FREE_SHIPPING_THRESHOLD_CENTS } from "./money";
import type { DeliveryZone } from "./zones";

/**
 * Delivery rules — PURE and framework-free so the exact same code prices the
 * cart in the browser (display) and the order on the server (authority, M5).
 *
 * Business rules (assumptions flagged — confirm with the business):
 *  - Metro zones (Johannesburg, Pretoria, Cape Town, Durban) may choose
 *    Same-Day Express (60–90 mins) OR Standard; everyone else gets Standard.
 *  - Standard Courier is FREE when the subtotal is strictly OVER R850.
 *    (ASSUMPTION: exactly R850.00 still pays. Flip FREE_SHIPPING_COMPARE below
 *    if the business means "R850 and above".)
 *  - Express is a flat fee and is NOT discounted by the free-shipping rule.
 *    (ASSUMPTION.)
 *  - Fee amounts are placeholders.
 */

export type DeliveryMethod = "same_day_express" | "nationwide_standard";

export const METRO_ZONES: readonly DeliveryZone[] = [
  "johannesburg",
  "pretoria",
  "cape_town",
  "durban",
];

export const STANDARD_FEE_CENTS = 6_500; // R65
export const EXPRESS_FEE_CENTS = 9_900; // R99

export interface DeliveryOption {
  method: DeliveryMethod;
  label: string;
  eta: string;
  feeCents: number;
}

export function isMetro(zone: DeliveryZone): boolean {
  return METRO_ZONES.includes(zone);
}

/** True when the order qualifies for free Standard shipping. */
export function qualifiesForFreeShipping(subtotalCents: number): boolean {
  return subtotalCents > FREE_SHIPPING_THRESHOLD_CENTS;
}

/** Cents still needed to qualify (0 if already qualifying). */
export function amountToFreeShipping(subtotalCents: number): number {
  return qualifiesForFreeShipping(subtotalCents)
    ? 0
    : FREE_SHIPPING_THRESHOLD_CENTS + 1 - subtotalCents;
}

export function feeFor(method: DeliveryMethod, subtotalCents: number): number {
  if (subtotalCents <= 0) return 0;
  if (method === "same_day_express") return EXPRESS_FEE_CENTS;
  return qualifiesForFreeShipping(subtotalCents) ? 0 : STANDARD_FEE_CENTS;
}

export function availableMethods(zone: DeliveryZone): DeliveryMethod[] {
  return isMetro(zone) ? ["same_day_express", "nationwide_standard"] : ["nationwide_standard"];
}

export function defaultMethod(zone: DeliveryZone): DeliveryMethod {
  return isMetro(zone) ? "same_day_express" : "nationwide_standard";
}

export function deliveryOptions(zone: DeliveryZone, subtotalCents: number): DeliveryOption[] {
  const meta: Record<DeliveryMethod, { label: string; eta: string }> = {
    same_day_express: { label: "Same-Day Express Courier", eta: "60–90 minutes" },
    nationwide_standard: { label: "Nationwide Standard Courier", eta: "1–3 business days" },
  };
  return availableMethods(zone).map((method) => ({
    method,
    ...meta[method],
    feeCents: feeFor(method, subtotalCents),
  }));
}

/**
 * Resolve what the customer will actually get. If the requested method isn't
 * available for the zone (e.g. Express requested for a non-metro city, or a
 * tampered request) it falls back to the zone's default — never trust the input.
 */
export function resolveDelivery(
  zone: DeliveryZone,
  requested: string | null | undefined,
  subtotalCents: number,
): { method: DeliveryMethod; feeCents: number } {
  const allowed = availableMethods(zone);
  const method = allowed.find((m) => m === requested) ?? defaultMethod(zone);
  return { method, feeCents: feeFor(method, subtotalCents) };
}
