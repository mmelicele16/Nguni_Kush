// @vitest-environment node
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readdirSync} from "node:fs";
import { removeDirectory } from "@/test-support/remove-directory";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { setSimulationProofDirectoryForTests } from "@/data/sqlite/local-simulation-proof-storage";
import { localAuthCookies } from "@/features/identity/server/local-auth";
import { PUT as putBasket } from "@/app/api/dev/simulation/basket/route";
import { POST as createOrder } from "@/app/api/dev/simulation/checkout/route";
import { POST as uploadProof } from "@/app/api/dev/simulation/payments/[paymentId]/proof/route";
import { GET as listPayments } from "@/app/api/dev/management/simulation/payments/route";
import { POST as reviewPayment } from "@/app/api/dev/management/simulation/payments/[paymentId]/review/route";
import { GET as proofFile } from "@/app/api/dev/management/simulation/proofs/[proofId]/file/route";
import type { SimulationEftPayment, SimulationManagementPayment, SimulationOrder } from "@/features/local-simulation/domain/models";

type TestSession = { token: string; csrf: string; identity: string };
const db = () => getDevelopmentDatabase();
const PNG_1X1 = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
let proofDirectory: string;

async function session(...roles: string[]): Promise<TestSession> {
  const identity = randomUUID();
  const token = randomBytes(32).toString("hex");
  const csrf = randomBytes(32).toString("hex");
  const now = new Date().toISOString();
  await db().prepare("INSERT INTO local_identities(id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES(?,?, 'x','x','{}','active',?,?)")
        .run(identity, `${roles.join("+")}-${identity}@ngunikush.test`, now, now);
  for (const role of roles) await db().prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES(?,?,?)").run(identity, role, now);
  await db().prepare("INSERT INTO local_sessions(id,identity_id,token_hash,csrf_hash,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?,?,?)")
        .run(randomUUID(), identity, createHash("sha256").update(token).digest("hex"), createHash("sha256").update(csrf).digest("hex"), now, new Date(Date.now() + 3600000).toISOString(), now);
  return { token, csrf, identity };
}

function headersFor(value: TestSession | undefined, method: string, json: boolean): Headers {
  const headers = new Headers();
  if (value) headers.set("cookie", `${localAuthCookies.session}=${value.token}; ${localAuthCookies.csrf}=${value.csrf}`);
  if (method !== "GET") {
    headers.set("origin", "http://localhost:3000");
    headers.set("host", "localhost:3000");
    if (json) headers.set("content-type", "application/json");
    if (value) headers.set("x-csrf-token", value.csrf);
  }
  return headers;
}
const jsonRequest = (url: string, value?: TestSession, method = "GET", body?: unknown) =>
  new Request(`http://localhost:3000${url}`, { method, headers: headersFor(value, method, true), ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
function uploadRequest(paymentId: string, value: TestSession, bytes: Uint8Array, extra?: Record<string, string>): Request {
  const form = new FormData();
  form.set("file", new File([new Uint8Array(bytes)], "proof.png", { type: "image/png" }));
  for (const [key, item] of Object.entries(extra ?? {})) form.set(key, item);
  return new Request(`http://localhost:3000/api/dev/simulation/payments/${paymentId}/proof`, { method: "POST", headers: headersFor(value, "POST", false), body: form });
}
const paymentParams = async (paymentId: string) => ({ params: Promise.resolve({ paymentId }) });
const proofParams = async (proofId: string) => ({ params: Promise.resolve({ proofId }) });
const count = async (sql: string, ...args: string[]) => (await db().prepare(sql).get(...args) as { count: number }).count;

async function placeEftOrder(customer: TestSession): Promise<SimulationOrder> {
  expect((await putBasket(jsonRequest("/api/dev/simulation/basket", customer, "PUT", { branchId: "development-branch-02", lines: [{ productId: "demo-nk-t-shirt", quantity: 2 }] }))).status).toBe(200);
  const response = await createOrder(jsonRequest("/api/dev/simulation/checkout", customer, "POST", {
    branchId: "development-branch-02", customerLabel: "EFT Tester", customerEmail: "eft@example.test", outcome: "eft", idempotencyKey: randomUUID(),
  }));
  expect(response.status).toBe(201);
  return (await response.json() as { order: SimulationOrder }).order;
}
async function review(value: TestSession, payment: { id: string; version: number }, decision: "verified" | "rejected", reason = "") {
  return await reviewPayment(jsonRequest(`/api/dev/management/simulation/payments/${payment.id}/review`, value, "POST", { decision, expectedVersion: payment.version, reason }), await paymentParams(payment.id));
}

let customer: TestSession, otherCustomer: TestSession, reviewer: TestSession, auditor: TestSession, branchManager: TestSession;

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "development");
  process.env.NGUNI_KUSH_DB_PATH = ":memory:";
  proofDirectory = mkdtempSync(join(tmpdir(), "nguni-sim-proofs-"));
  setSimulationProofDirectoryForTests(proofDirectory);
  void db();
  customer = await session("customer-preview");
  otherCustomer = await session("customer-preview");
  reviewer = await session("head-office-reviewer");
  auditor = await session("read-only-auditor");
  branchManager = await session("branch-manager");
});

afterAll(async () => {
  await db().close();
  setSimulationProofDirectoryForTests(null);
  removeDirectory(proofDirectory);
  delete process.env.NGUNI_KUSH_DB_PATH;
  vi.unstubAllEnvs();
});

describe("simulated EFT checkout", () => {
  it("refuses regulated products at the basket boundary with a clear 400 and stores nothing", async () => {
    for (const slug of ["single-pre-roll", "chocolate-bar", "infused-tea"]) {
      const response = await putBasket(jsonRequest("/api/dev/simulation/basket", customer, "PUT", { branchId: "development-branch-02", lines: [{ productId: `demo-nk-${slug}`, quantity: 1 }] }));
      expect(response.status).toBe(400);
      expect(JSON.stringify(await response.json())).toMatch(/regulated product.*switched off/);
    }
    expect(await count("SELECT COUNT(*) AS count FROM local_simulation_basket_lines l JOIN local_synthetic_catalogue d ON d.product_information_id=l.product_information_id WHERE d.regulated_gate=1")).toBe(0);
  });
  it("snapshots an EFT order with a server-calculated amount and empties the basket", async () => {
    const order = await placeEftOrder(customer);
    expect(order).toMatchObject({ status: "simulated_eft_pending", paymentOutcome: "eft_pending", paymentMethod: "simulated_eft" });
    expect(order.eftPayment).toMatchObject({ status: "awaiting_proof", version: 1, paymentReference: order.reference, amountZarCents: order.totalZarCents, proofs: [], reviews: [] });
    expect(order.totalZarCents).toBeGreaterThan(0);
    expect(await count("SELECT COUNT(*) AS count FROM local_simulation_basket_lines l JOIN local_simulation_baskets b ON b.id=l.basket_id WHERE b.identity_id=? AND b.branch_id='development-branch-02'", customer.identity)).toBe(0);
  });

  it("rejects card and forged-amount checkout requests without creating records", async () => {
    await putBasket(jsonRequest("/api/dev/simulation/basket", customer, "PUT", { branchId: "development-branch-01", lines: [{ productId: "demo-nk-t-shirt", quantity: 1 }] }));
    const before = await count("SELECT COUNT(*) AS count FROM local_simulation_eft_payments");
    const base = { branchId: "development-branch-01", customerLabel: "Tester", customerEmail: "t@example.test", idempotencyKey: randomUUID() };
    const card = await createOrder(jsonRequest("/api/dev/simulation/checkout", customer, "POST", { ...base, outcome: "card" }));
    expect(card.status).toBe(400);
    expect((await card.json() as { message: string }).message).toMatch(/Card payments are not available/);
    expect((await createOrder(jsonRequest("/api/dev/simulation/checkout", customer, "POST", { ...base, outcome: "eft", amountZarCents: 1 }))).status).toBe(400);
    expect(await count("SELECT COUNT(*) AS count FROM local_simulation_eft_payments")).toBe(before);
  });
});

describe("synthetic proof upload", () => {
  it("validates bytes and ownership, and stores nothing on rejection", async () => {
    const payment = (await placeEftOrder(customer)).eftPayment!;
    const filesBefore = readdirSync(proofDirectory).length;
    expect((await uploadProof(uploadRequest(payment.id, customer, new TextEncoder().encode("not an image")), await paymentParams(payment.id))).status).toBe(400);
    expect((await uploadProof(uploadRequest(payment.id, customer, PNG_1X1, { note: "x" }), await paymentParams(payment.id))).status).toBe(400);
    expect((await uploadProof(uploadRequest(payment.id, otherCustomer, PNG_1X1), await paymentParams(payment.id))).status).toBe(404);
    expect((await uploadProof(uploadRequest(payment.id, reviewer, PNG_1X1), await paymentParams(payment.id))).status).toBe(403);
    const noCsrf = uploadRequest(payment.id, customer, PNG_1X1);
    noCsrf.headers.delete("x-csrf-token");
    expect((await uploadProof(noCsrf, await paymentParams(payment.id))).status).toBe(403);
    expect(readdirSync(proofDirectory).length).toBe(filesBefore);
    expect(await count("SELECT COUNT(*) AS count FROM local_simulation_payment_proofs WHERE payment_id=?", payment.id)).toBe(0);
    expect((await db().prepare("SELECT status FROM local_simulation_eft_payments WHERE id=?").get(payment.id) as { status: string }).status).toBe("awaiting_proof");
  });

  it("accepts one proof, then blocks re-upload while it awaits review", async () => {
    const payment = (await placeEftOrder(customer)).eftPayment!;
    const ok = await uploadProof(uploadRequest(payment.id, customer, PNG_1X1), await paymentParams(payment.id));
    expect(ok.status).toBe(201);
    const updated = (await ok.json() as { payment: SimulationEftPayment }).payment;
    expect(updated).toMatchObject({ status: "proof_submitted", version: 2, proofs: [expect.objectContaining({ mediaType: "image/png", byteSize: PNG_1X1.byteLength })] });
    const filesAfterFirst = readdirSync(proofDirectory).length;
    expect((await uploadProof(uploadRequest(payment.id, customer, PNG_1X1), await paymentParams(payment.id))).status).toBe(409);
    expect(readdirSync(proofDirectory).length).toBe(filesAfterFirst);
    expect(await count("SELECT COUNT(*) AS count FROM access_audit_events WHERE action='simulation.payment_proof_submitted' AND subject_identity_id=?", customer.identity)).toBeGreaterThanOrEqual(1);
  });
});

describe("head-office review", () => {
  it("enforces permission, scope, version and reasons across a reject → resubmit → verify cycle", async () => {
    const order = await placeEftOrder(customer);
    const id = order.eftPayment!.id;
    await uploadProof(uploadRequest(id, customer, PNG_1X1), await paymentParams(id));
    const listed = await listPayments(jsonRequest("/api/dev/management/simulation/payments", auditor));
    expect(listed.status).toBe(200);
    let payment = (await listed.json() as { payments: SimulationManagementPayment[] }).payments.find((p) => p.id === id)!;
    expect(payment).toMatchObject({ status: "proof_submitted", version: 2, orderReference: order.reference, customerLabel: "EFT Tester" });
    const proofId = payment.proofs[0]!.id;

    for (const denied of [customer, auditor, branchManager]) {
      expect((await review(denied, payment, "verified")).status).toBe(403);
      expect((await proofFile(jsonRequest(`/api/dev/management/simulation/proofs/${proofId}/file`, denied), await proofParams(proofId))).status).toBe(403);
    }
    expect((await listPayments(jsonRequest("/api/dev/management/simulation/payments", customer))).status).toBe(403);
    expect((await listPayments(jsonRequest("/api/dev/management/simulation/payments", branchManager))).status).toBe(403);

    const file = await proofFile(jsonRequest(`/api/dev/management/simulation/proofs/${proofId}/file?preview=1`, reviewer), await proofParams(proofId));
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe("image/png");
    expect(file.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(PNG_1X1);

    expect((await review(reviewer, payment, "rejected", " ")).status).toBe(400);
    expect((await review(reviewer, { id, version: 1 }, "verified")).status).toBe(409);
    expect(await count("SELECT COUNT(*) AS count FROM local_simulation_payment_reviews WHERE payment_id=?", id)).toBe(0);

    const rejected = await review(reviewer, payment, "rejected", "Reference does not match");
    expect(rejected.status).toBe(200);
    payment = (await rejected.json() as { payment: SimulationManagementPayment }).payment;
    expect(payment).toMatchObject({ status: "rejected", version: 3, reviews: [expect.objectContaining({ decision: "rejected", reason: "Reference does not match" })] });

    expect((await uploadProof(uploadRequest(id, customer, PNG_1X1), await paymentParams(id))).status).toBe(201);
    payment = { ...payment, version: 4 };
    const verified = await review(reviewer, payment, "verified");
    expect(verified.status).toBe(200);
    expect((await verified.json() as { payment: SimulationManagementPayment }).payment).toMatchObject({ status: "verified", version: 5 });
    expect((await review(reviewer, { id, version: 5 }, "rejected", "Second thoughts")).status).toBe(409);
    expect((await uploadProof(uploadRequest(id, customer, PNG_1X1), await paymentParams(id))).status).toBe(409);

    // The order snapshot is unchanged by review: still a simulated EFT test order, never "accepted".
    expect(await db().prepare("SELECT status,payment_outcome FROM local_simulation_orders WHERE id=?").get(order.id)).toEqual({ status: "simulated_eft_pending", payment_outcome: "eft_pending" });
    expect(await count("SELECT COUNT(*) AS count FROM access_audit_events WHERE action='simulation.payment_reviewed' AND actor_identity_id=?", reviewer.identity)).toBe(2);
  });

  it("blocks a reviewer from reviewing their own simulated payment", async () => {
    const both = await session("customer-preview", "head-office-administrator");
    const id = (await placeEftOrder(both)).eftPayment!.id;
    await uploadProof(uploadRequest(id, both, PNG_1X1), await paymentParams(id));
    expect((await review(both, { id, version: 2 }, "verified")).status).toBe(403);
    expect(await count("SELECT COUNT(*) AS count FROM local_simulation_payment_reviews WHERE payment_id=?", id)).toBe(0);
  });

  it("returns 404 for unknown payments and proofs and is disabled outside development", async () => {
    const unknown = randomUUID();
    expect((await review(reviewer, { id: unknown, version: 1 }, "verified")).status).toBe(404);
    expect((await proofFile(jsonRequest(`/api/dev/management/simulation/proofs/${unknown}/file`, reviewer), await proofParams(unknown))).status).toBe(404);
    vi.stubEnv("NODE_ENV", "production");
    expect((await listPayments(jsonRequest("/api/dev/management/simulation/payments", reviewer))).status).toBe(404);
    expect((await uploadProof(uploadRequest(unknown, customer, PNG_1X1), await paymentParams(unknown))).status).toBe(404);
    vi.stubEnv("NODE_ENV", "development");
  });
});

describe("database integrity", () => {
  it("rejects illegal status transitions and edits to proofs and reviews", async () => {
    const id = (await placeEftOrder(customer)).eftPayment!.id;
    await expect((async () => await db().prepare("UPDATE local_simulation_eft_payments SET status='verified',version=version+1 WHERE id=?").run(id))()).rejects.toThrow(/invalid simulated EFT payment transition/);
    await expect((async () => await db().prepare("UPDATE local_simulation_eft_payments SET amount_zar_cents=1,status='proof_submitted',version=version+1 WHERE id=?").run(id))()).rejects.toThrow(/invalid simulated EFT payment transition/);
    await expect((async () => await db().prepare("DELETE FROM local_simulation_eft_payments WHERE id=?").run(id))()).rejects.toThrow(/append-only/);
    await expect((async () => await db().prepare("UPDATE local_simulation_payment_proofs SET byte_size=1").run())()).rejects.toThrow(/immutable/);
    await expect((async () => await db().prepare("DELETE FROM local_simulation_payment_reviews").run())()).rejects.toThrow(/append-only/);
    await expect((async () => await db().prepare("DELETE FROM local_simulation_orders").run())()).rejects.toThrow(/append-only/);
  });
});
