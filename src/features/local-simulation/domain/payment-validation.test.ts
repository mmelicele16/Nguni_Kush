import { describe, expect, it } from "vitest";
import { inspectSimulationProof, parseReviewBody } from "./payment-validation";
import { MAX_SIMULATION_PROOF_BYTES } from "./models";

const PNG_1X1 = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
const PDF = new TextEncoder().encode("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

describe("inspectSimulationProof", () => {
  it("identifies allowed types from their bytes", () => {
    expect(inspectSimulationProof(PNG_1X1)).toEqual({ mime: "image/png", extension: "png" });
    expect(inspectSimulationProof(PDF)).toEqual({ mime: "application/pdf", extension: "pdf" });
  });
  it("rejects empty, oversized and disguised files", () => {
    expect(() => inspectSimulationProof(new Uint8Array())).toThrow(/non-empty/);
    const big = new Uint8Array(MAX_SIMULATION_PROOF_BYTES + 1);
    big.set(PNG_1X1);
    expect(() => inspectSimulationProof(big)).toThrow(/5 MiB/);
    expect(() => inspectSimulationProof(new TextEncoder().encode("<script>alert(1)</script>"))).toThrow(/PDF, JPEG, PNG or WebP/);
    expect(() => inspectSimulationProof(new TextEncoder().encode("%PDF-1.4 truncated"))).toThrow(/PDF, JPEG, PNG or WebP/);
  });
});

describe("parseReviewBody", () => {
  it("accepts a verification with an empty reason and trims rejection reasons", () => {
    expect(parseReviewBody({ decision: "verified", expectedVersion: 2, reason: "" })).toEqual({ decision: "verified", expectedVersion: 2, reason: "" });
    expect(parseReviewBody({ decision: "rejected", expectedVersion: 2, reason: "  Amount does not match  " })).toEqual({ decision: "rejected", expectedVersion: 2, reason: "Amount does not match" });
  });
  it.each([
    null, [], "verified",
    { decision: "rejected", expectedVersion: 2, reason: "  " },
    { decision: "approved", expectedVersion: 2, reason: "" },
    { decision: "verified", expectedVersion: "2", reason: "" },
    { decision: "verified", expectedVersion: 0, reason: "" },
    { decision: "verified", expectedVersion: 1.5, reason: "" },
    { decision: "verified", expectedVersion: 2, reason: null },
    { decision: "verified", expectedVersion: 2 },
    { decision: "verified", expectedVersion: 2, reason: "", amountZarCents: 1 },
    { decision: "rejected", expectedVersion: 2, reason: "x".repeat(501) },
  ])("rejects malformed body %#", (body) => {
    expect(parseReviewBody(body)).toBeNull();
  });
});
