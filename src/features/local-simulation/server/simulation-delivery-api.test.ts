// @vitest-environment node
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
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
import { GET as listDeliveries } from "@/app/api/dev/management/simulation/deliveries/route";
import { POST as advanceDelivery } from "@/app/api/dev/management/simulation/deliveries/[deliveryId]/advance/route";
import { getLocalSimulationDataSource } from "@/server/local-simulation";
import type { SimulationDeliveryStatus, SimulationManagementDelivery, SimulationManagementPayment, SimulationOrder } from "@/features/local-simulation/domain/models";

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
function uploadRequest(paymentId: string, value: TestSession): Request {
  const form = new FormData();
  form.set("file", new File([new Uint8Array(PNG_1X1)], "proof.png", { type: "image/png" }));
  return new Request(`http://localhost:3000/api/dev/simulation/payments/${paymentId}/proof`, { method: "POST", headers: headersFor(value, "POST", false), body: form });
}
const idParams = async (deliveryId: string) => ({ params: Promise.resolve({ deliveryId }) });
const payParams = async (paymentId: string) => ({ params: Promise.resolve({ paymentId }) });
const count = async (sql: string, ...args: string[]) => (await db().prepare(sql).get(...args) as { count: number }).count;

async function place(customer: TestSession, outcome: "succeeded" | "failed" | "cancelled" | "eft", deliveryMethod?: string, key: string = randomUUID()) {
  await putBasket(jsonRequest("/api/dev/simulation/basket", customer, "PUT", { branchId: "development-branch-02", lines: [{ productId: "demo-nk-t-shirt", quantity: 1 }] }));
  return await createOrder(jsonRequest("/api/dev/simulation/checkout", customer, "POST", {
      branchId: "development-branch-02", customerLabel: "Delivery Tester", customerEmail: "delivery@example.test", outcome, idempotencyKey: key,
      ...(deliveryMethod === undefined ? {} : { deliveryMethod }),
    }));
}
async function placed(customer: TestSession, outcome: "succeeded" | "eft", deliveryMethod?: string): Promise<SimulationOrder> {
  const response = await place(customer, outcome, deliveryMethod);
  expect(response.status).toBe(201);
  return (await response.json() as { order: SimulationOrder }).order;
}
async function deliveryOf(actor: TestSession, orderId: string): Promise<SimulationManagementDelivery> {
  const list = await listDeliveries(jsonRequest("/api/dev/management/simulation/deliveries", actor));
  expect(list.status).toBe(200);
  return (await list.json() as { deliveries: SimulationManagementDelivery[] }).deliveries.find((d) => d.orderId === orderId)!;
}
const advance = async (actor: TestSession, delivery: { id: string; version: number }, toStatus: string, note = "") =>
  await advanceDelivery(jsonRequest(`/api/dev/management/simulation/deliveries/${delivery.id}/advance`, actor, "POST", { expectedVersion: delivery.version, toStatus, note }), await idParams(delivery.id));
async function step(actor: TestSession, orderId: string, toStatus: SimulationDeliveryStatus) {
  const before = await deliveryOf(actor, orderId);
  const response = await advance(actor, before, toStatus, `to ${toStatus}`);
  expect(response.status).toBe(200);
  return (await response.json() as { delivery: SimulationManagementDelivery }).delivery;
}

let customer: TestSession, other: TestSession, reviewer: TestSession, auditor: TestSession, branchManager: TestSession;

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "development");
  process.env.NGUNI_KUSH_DB_PATH = ":memory:";
  proofDirectory = mkdtempSync(join(tmpdir(), "nguni-sim-delivery-"));
  setSimulationProofDirectoryForTests(proofDirectory);
  void db();
  customer = await session("customer-preview");
  other = await session("customer-preview");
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

describe("delivery creation at checkout", () => {
  it("starts a successful order as preparing, defaulting to courier, and records the first event", async () => {
    const order = await placed(customer, "succeeded");
    expect(order.delivery).toMatchObject({ method: "courier", status: "preparing", version: 1 });
    expect(order.delivery!.events).toEqual([expect.objectContaining({ status: "preparing" })]);
    expect((await getLocalSimulationDataSource().getOwnOrder(customer.identity, order.id))!.delivery!.id).toBe(order.delivery!.id);
  });
  it("honours collection, and holds an EFT order at awaiting_payment", async () => {
    expect((await placed(customer, "succeeded", "collection")).delivery).toMatchObject({ method: "collection", status: "preparing" });
    expect((await placed(customer, "eft", "courier")).delivery).toMatchObject({ method: "courier", status: "awaiting_payment" });
  });
  it("creates no delivery for failed or cancelled outcomes, and rejects unknown methods without storing anything", async () => {
    for (const outcome of ["failed", "cancelled"] as const) {
      const response = await place(customer, outcome);
      expect(response.status).toBe(201);
      expect((await response.json() as { order: SimulationOrder }).order.delivery).toBeNull();
    }
    const before = await count("SELECT COUNT(*) AS count FROM local_simulation_deliveries");
    for (const bad of ["drone", "", null, 1, ["courier"]]) expect((await place(customer, "succeeded", bad as never)).status).toBe(400);
    expect(await count("SELECT COUNT(*) AS count FROM local_simulation_deliveries")).toBe(before);
  });
  it("treats a retried submission as the same order and refuses a changed delivery method", async () => {
    const key = randomUUID();
    const first = await place(customer, "succeeded", "courier", key);
    expect(first.status).toBe(201);
    const retry = await place(customer, "succeeded", "courier", key);
    expect(retry.status).toBe(200);
    expect((await retry.json() as { duplicate: boolean }).duplicate).toBe(true);
    expect((await place(customer, "succeeded", "collection", key)).status).toBe(409);
  });
});

describe("head-office delivery management", () => {
  it("lists deliveries for head-office readers only and requires a session", async () => {
    await placed(customer, "succeeded");
    expect((await listDeliveries(jsonRequest("/api/dev/management/simulation/deliveries"))).status).toBe(401);
    expect((await listDeliveries(jsonRequest("/api/dev/management/simulation/deliveries", customer))).status).toBe(403);
    expect((await listDeliveries(jsonRequest("/api/dev/management/simulation/deliveries", branchManager))).status).toBe(403);
    expect((await listDeliveries(jsonRequest("/api/dev/management/simulation/deliveries", auditor))).status).toBe(200);
  });
  it("only head-office users with the delivery permission can advance, and read-only users cannot", async () => {
    const order = await placed(customer, "succeeded");
    const delivery = await deliveryOf(reviewer, order.id);
    for (const denied of [customer, other, auditor, branchManager]) expect((await advance(denied, delivery, "dispatched")).status).toBe(403);
    expect((await advance(undefined as never, delivery, "dispatched")).status).toBe(403); // no session means no CSRF token, which the route rejects first
    expect(await deliveryOf(reviewer, order.id)).toMatchObject({ status: "preparing", version: 1 });
  });
  it("walks a courier order through a failed attempt, a retry and delivery, with an append-only history", async () => {
    const order = await placed(customer, "succeeded", "courier");
    await step(reviewer, order.id, "dispatched");
    await step(reviewer, order.id, "out_for_delivery");
    expect((await step(reviewer, order.id, "delivery_failed")).status).toBe("delivery_failed");
    await step(reviewer, order.id, "out_for_delivery");
    const done = await step(reviewer, order.id, "delivered");
    expect(done).toMatchObject({ status: "delivered", version: 6 });
    expect(done.events.map((e) => e.status)).toEqual(["preparing", "dispatched", "out_for_delivery", "delivery_failed", "out_for_delivery", "delivered"]);
    expect((await advance(reviewer, done, "out_for_delivery")).status).toBe(409);
    expect((await getLocalSimulationDataSource().getOwnOrder(customer.identity, order.id))!.delivery!.status).toBe("delivered");
    expect(await getLocalSimulationDataSource().getOwnOrder(other.identity, order.id)).toBeNull();
  });
  it("walks a collection order and refuses courier-only steps", async () => {
    const order = await placed(customer, "succeeded", "collection");
    const start = await deliveryOf(reviewer, order.id);
    expect((await advance(reviewer, start, "dispatched")).status).toBe(409);
    await step(reviewer, order.id, "ready_for_collection");
    expect((await step(reviewer, order.id, "collected")).status).toBe("collected");
  });
  it("rejects skipped steps, stale versions and malformed bodies and leaves state and history unchanged", async () => {
    const order = await placed(customer, "succeeded");
    const delivery = await deliveryOf(reviewer, order.id);
    const events = async () => await count("SELECT COUNT(*) AS count FROM local_simulation_delivery_events");
    const before = await events();
    expect((await advance(reviewer, delivery, "delivered")).status).toBe(409);
    expect((await advance(reviewer, { ...delivery, version: 99 }, "dispatched")).status).toBe(409);
    const path = `/api/dev/management/simulation/deliveries/${delivery.id}/advance`;
    for (const body of [
      { expectedVersion: 1, toStatus: "dispatched" },
      { expectedVersion: 1, toStatus: "dispatched", note: "", extra: true },
      { expectedVersion: "1", toStatus: "dispatched", note: "" },
      { expectedVersion: 1, toStatus: "preparing", note: "" },
      { expectedVersion: 1, toStatus: "dispatched", note: null },
      { expectedVersion: 1, toStatus: "dispatched", note: "x".repeat(201) },
      [],
    ]) expect((await advanceDelivery(jsonRequest(path, reviewer, "POST", body), await idParams(delivery.id))).status).toBe(400);
    expect((await advanceDelivery(jsonRequest("/api/dev/management/simulation/deliveries/not-a-uuid/advance", reviewer, "POST", { expectedVersion: 1, toStatus: "dispatched", note: "" }), await idParams("not-a-uuid"))).status).toBe(404);
    expect((await advanceDelivery(jsonRequest(path, reviewer, "POST", { expectedVersion: 1, toStatus: "dispatched", note: "" }), await idParams(randomUUID()))).status).toBe(404);
    expect(await events()).toBe(before);
    expect(await deliveryOf(reviewer, order.id)).toMatchObject({ status: "preparing", version: 1 });
  });
  it("blocks head office from advancing the delivery of its own test order", async () => {
    const both = await session("customer-preview", "head-office-reviewer");
    const order = await placed(both, "succeeded");
    const delivery = await deliveryOf(both, order.id);
    const response = await advance(both, delivery, "dispatched");
    expect(response.status).toBe(403);
    expect(await deliveryOf(both, order.id)).toMatchObject({ status: "preparing", version: 1 });
  });
});

describe("delivery follows payment", () => {
  it("cannot be advanced while awaiting payment, starts on verification, and stays held on rejection", async () => {
    const order = await placed(customer, "eft");
    const held = await deliveryOf(reviewer, order.id);
    expect(held.status).toBe("awaiting_payment");
    expect((await advance(reviewer, held, "dispatched")).status).toBe(409);

    const paymentId = order.eftPayment!.id;
    expect((await uploadProof(uploadRequest(paymentId, customer), await payParams(paymentId))).status).toBeLessThan(300);
    const payments = (await (await listPayments(jsonRequest("/api/dev/management/simulation/payments", auditor))).json() as { payments: SimulationManagementPayment[] }).payments;
    let payment = payments.find((p) => p.id === paymentId)!;
    const decide = async (decision: string, reason: string) => await reviewPayment(jsonRequest(`/api/dev/management/simulation/payments/${paymentId}/review`, reviewer, "POST", { decision, expectedVersion: payment.version, reason }), await payParams(paymentId));

    expect((await decide("rejected", "Amount does not match")).status).toBe(200);
    expect(await deliveryOf(reviewer, order.id)).toMatchObject({ status: "awaiting_payment", version: 1 });

    expect((await uploadProof(uploadRequest(paymentId, customer), await payParams(paymentId))).status).toBeLessThan(300);
    payment = (await (await listPayments(jsonRequest("/api/dev/management/simulation/payments", auditor))).json() as { payments: SimulationManagementPayment[] }).payments.find((p) => p.id === paymentId)!;
    expect((await decide("verified", "")).status).toBe(200);
    const started = await deliveryOf(reviewer, order.id);
    expect(started).toMatchObject({ status: "preparing", version: 2 });
    expect(started.events.map((e) => e.status)).toEqual(["awaiting_payment", "preparing"]);
    expect((await step(reviewer, order.id, "dispatched")).status).toBe("dispatched");
  });
});

describe("database integrity", () => {
  it("enforces the state machine, the payment prerequisite and append-only history in SQLite itself", async () => {
    const paid = await placed(customer, "succeeded");
    const held = await placed(customer, "eft");
    const failed = (await (await place(customer, "failed")).json() as { order: SimulationOrder }).order;
    const update = async (id: string, status: string, version: number) => await db().prepare("UPDATE local_simulation_deliveries SET status=?,version=? WHERE id=?").run(status, version, id);
    await expect((async () => await update(paid.delivery!.id, "delivered", 2))()).rejects.toThrow(/invalid simulated delivery transition/);
    await expect((async () => await update(paid.delivery!.id, "dispatched", 5))()).rejects.toThrow(/invalid simulated delivery transition/);
    await expect((async () => await update(held.delivery!.id, "preparing", 2))()).rejects.toThrow(/invalid simulated delivery transition/);
    await expect((async () => await db().prepare("UPDATE local_simulation_deliveries SET method='collection' WHERE id=?").run(paid.delivery!.id))()).rejects.toThrow(/invalid simulated delivery transition/);
    await expect((async () => await db().prepare("DELETE FROM local_simulation_deliveries WHERE id=?").run(paid.delivery!.id))()).rejects.toThrow(/append-only/);
    await expect((async () => await db().prepare("UPDATE local_simulation_delivery_events SET note='x' WHERE delivery_id=?").run(paid.delivery!.id))()).rejects.toThrow(/immutable/);
    await expect((async () => await db().prepare("DELETE FROM local_simulation_delivery_events WHERE delivery_id=?").run(paid.delivery!.id))()).rejects.toThrow(/append-only/);
    const now = new Date().toISOString();
    await expect((async () => await db().prepare("INSERT INTO local_simulation_deliveries(id,order_id,identity_id,branch_id,method,status,version,created_at,updated_at) VALUES(?,?,?,?,?,?,1,?,?)")
                .run(randomUUID(), failed.id, customer.identity, failed.branchId, "courier", "preparing", now, now))()).rejects.toThrow(/needs a paid or awaiting-transfer test order/);
  });
});
