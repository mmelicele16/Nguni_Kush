import { describe, expect, it } from "vitest";
import {
  EXPRESS_FEE_CENTS,
  STANDARD_FEE_CENTS,
  amountToFreeShipping,
  availableMethods,
  deliveryOptions,
  feeFor,
  qualifiesForFreeShipping,
  resolveDelivery,
} from "../delivery";
import type { DeliveryZone } from "../zones";

const R850 = 85_000;

describe("free shipping threshold (strictly over R850)", () => {
  it("charges standard fee at R849.99", () => {
    expect(feeFor("nationwide_standard", R850 - 1)).toBe(STANDARD_FEE_CENTS);
    expect(qualifiesForFreeShipping(R850 - 1)).toBe(false);
  });
  it("still charges at exactly R850.00", () => {
    expect(feeFor("nationwide_standard", R850)).toBe(STANDARD_FEE_CENTS);
    expect(qualifiesForFreeShipping(R850)).toBe(false);
  });
  it("is free at R850.01", () => {
    expect(feeFor("nationwide_standard", R850 + 1)).toBe(0);
    expect(qualifiesForFreeShipping(R850 + 1)).toBe(true);
  });
  it("reports the remaining amount to qualify", () => {
    expect(amountToFreeShipping(R850 - 1)).toBe(2); // R849.99 + R0.02 = R850.01
    expect(amountToFreeShipping(R850)).toBe(1);
    expect(amountToFreeShipping(R850 + 1)).toBe(0);
    expect(amountToFreeShipping(0)).toBe(R850 + 1);
  });
  it("charges nothing for an empty cart", () => {
    expect(feeFor("nationwide_standard", 0)).toBe(0);
    expect(feeFor("same_day_express", 0)).toBe(0);
  });
});

describe("express is a flat fee, not discounted by the free-shipping rule", () => {
  it("charges express even on a large order", () => {
    expect(feeFor("same_day_express", R850 * 10)).toBe(EXPRESS_FEE_CENTS);
  });
});

describe("zone availability", () => {
  const metros: DeliveryZone[] = ["johannesburg", "pretoria", "cape_town", "durban"];
  it.each(metros)("%s offers express and standard, express first", (z) => {
    expect(availableMethods(z)).toEqual(["same_day_express", "nationwide_standard"]);
  });
  it("nationwide offers standard only", () => {
    expect(availableMethods("nationwide")).toEqual(["nationwide_standard"]);
    expect(deliveryOptions("nationwide", 10_000).map((o) => o.method)).toEqual(["nationwide_standard"]);
  });
  it("labels and ETAs match the spec", () => {
    const [express, standard] = deliveryOptions("cape_town", 10_000);
    expect(express).toMatchObject({ label: "Same-Day Express Courier", eta: "60–90 minutes" });
    expect(standard).toMatchObject({ label: "Nationwide Standard Courier", eta: "1–3 business days" });
  });
});

describe("resolveDelivery never trusts the requested method", () => {
  it("honours a valid request", () => {
    expect(resolveDelivery("durban", "nationwide_standard", 10_000)).toEqual({
      method: "nationwide_standard",
      feeCents: STANDARD_FEE_CENTS,
    });
  });
  it("falls back to standard when express is requested outside a metro", () => {
    expect(resolveDelivery("nationwide", "same_day_express", 10_000)).toEqual({
      method: "nationwide_standard",
      feeCents: STANDARD_FEE_CENTS,
    });
  });
  it("falls back to the zone default for garbage / missing input", () => {
    expect(resolveDelivery("johannesburg", "teleport", 10_000).method).toBe("same_day_express");
    expect(resolveDelivery("johannesburg", null, 10_000).method).toBe("same_day_express");
    expect(resolveDelivery("nationwide", undefined, 10_000).method).toBe("nationwide_standard");
  });
});
