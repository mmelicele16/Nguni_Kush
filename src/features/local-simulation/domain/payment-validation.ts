import { inspectComplianceEvidence } from "@/features/compliance/domain/evidence-validation";
import { MAX_SIMULATION_PROOF_BYTES, type SimulationReviewDecision } from "./models";

export type SimulationProofType = { mime: "application/pdf" | "image/jpeg" | "image/png" | "image/webp"; extension: "pdf" | "jpg" | "png" | "webp" };

/**
 * Identifies a synthetic proof-of-payment file from its bytes (never from the
 * browser-declared type or filename). Accepts PDF, JPEG, PNG and WebP up to 5 MiB.
 */
export function inspectSimulationProof(bytes: Uint8Array): SimulationProofType {
  if (bytes.byteLength === 0) throw new Error("Choose a non-empty proof file.");
  if (bytes.byteLength > MAX_SIMULATION_PROOF_BYTES) throw new Error("The proof file must be 5 MiB or smaller.");
  let detected: { mime: string; extension: string };
  try {
    detected = inspectComplianceEvidence(bytes);
  } catch {
    throw new Error("Upload a PDF, JPEG, PNG or WebP file.");
  }
  const allowed: Record<string, SimulationProofType> = {
    "application/pdf": { mime: "application/pdf", extension: "pdf" },
    "image/jpeg": { mime: "image/jpeg", extension: "jpg" },
    "image/png": { mime: "image/png", extension: "png" },
    "image/webp": { mime: "image/webp", extension: "webp" },
  };
  const type = allowed[detected.mime];
  if (!type) throw new Error("Upload a PDF, JPEG, PNG or WebP file.");
  return type;
}

export type ReviewInput = { expectedVersion: number; decision: SimulationReviewDecision; reason: string };

/** Strict shape validation for a head-office review request. Returns null for any malformed body. */
export function parseReviewBody(body: unknown): ReviewInput | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const value = body as Record<string, unknown>;
  if (Object.keys(value).sort().join(",") !== "decision,expectedVersion,reason") return null;
  const { decision, expectedVersion, reason } = value;
  if (decision !== "verified" && decision !== "rejected") return null;
  if (typeof expectedVersion !== "number" || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) return null;
  if (typeof reason !== "string" || reason.length > 500) return null;
  const trimmed = reason.trim();
  if (decision === "rejected" && trimmed.length < 3) return null;
  return { decision, expectedVersion, reason: trimmed };
}
