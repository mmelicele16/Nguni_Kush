// @vitest-environment node
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { localAuthCookies } from "@/features/identity/server/local-auth";
import { GET as getBasket, PUT as putBasket } from "@/app/api/dev/simulation/basket/route";
import { POST as createOrder } from "@/app/api/dev/simulation/checkout/route";
import { GET as managementOrders } from "@/app/api/dev/management/simulation/orders/route";

type TestSession = { token: string; csrf: string; identity: string };
const db = () => getDevelopmentDatabase();
const sessions: TestSession[] = [];

async function session(role: string): Promise<TestSession> {
  const identity = randomUUID();
  const token = randomBytes(32).toString("hex");
  const csrf = randomBytes(32).toString("hex");
  const now = new Date().toISOString();
  await db().prepare("INSERT INTO local_identities(id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES(?,?, 'x','x','{}','active',?,?)")
        .run(identity, `${role}-${identity}@ngunikush.test`, now, now);
  await db().prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES(?,?,?)").run(identity, role, now);
  await db().prepare("INSERT INTO local_sessions(id,identity_id,token_hash,csrf_hash,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?,?,?)")
        .run(randomUUID(), identity, createHash("sha256").update(token).digest("hex"), createHash("sha256").update(csrf).digest("hex"), now, new Date(Date.now() + 3600000).toISOString(), now);
  const value = { token, csrf, identity };
  sessions.push(value);
  return value;
}

function request(url: string, value?: TestSession, method = "GET", body?: unknown): Request {
  const headers = new Headers();
  if (value) headers.set("cookie", `${localAuthCookies.session}=${value.token}; ${localAuthCookies.csrf}=${value.csrf}`);
  if (method !== "GET") {
    headers.set("origin", "http://localhost:3000");
    headers.set("host", "localhost:3000");
    headers.set("content-type", "application/json");
    if (value) headers.set("x-csrf-token", value.csrf);
  }
  return new Request(`http://localhost:3000${url}`, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}

let customer: TestSession;
let otherCustomer: TestSession;
let office: TestSession;

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "development");
  process.env.NGUNI_KUSH_DB_PATH = ":memory:";
  void db();
  customer = await session("customer-preview");
  otherCustomer = await session("customer-preview");
  office = await session("head-office-administrator");
});

afterAll(async () => {
  await db().close();
  delete process.env.NGUNI_KUSH_DB_PATH;
  vi.unstubAllEnvs();
});

describe("local simulation API security and integrity", () => {
  it("rejects forged prices, unexpected fields and invalid quantities without changing a basket", async () => {
    expect((await getBasket(request("/api/dev/simulation/basket?branchId=development-branch-01", customer))).status).toBe(200);
    const malformedBodies = [
      { branchId: "development-branch-01", lines: [{ productId: "demo-nk-t-shirt", quantity: 1, price: 1 }] },
      { branchId: "development-branch-01", lines: [{ productId: "demo-nk-t-shirt", quantity: 99 }] },
      { branchId: "development-branch-01", lines: [{ productId: "demo-nk-t-shirt", quantity: "1" }] },
    ];
    for (const body of malformedBodies) {
      expect((await putBasket(request("/api/dev/simulation/basket", customer, "PUT", body))).status).toBe(400);
    }
    const unchanged = await getBasket(request("/api/dev/simulation/basket?branchId=development-branch-01", customer));
    expect(await unchanged.json()).toMatchObject({ basket: { lines: [] } });
  });

  it("requires synthetic checkout details and creates no order or audit event for invalid requests", async () => {
    const beforeOrders = (await db().prepare("SELECT COUNT(*) AS count FROM local_simulation_orders").get() as { count: number }).count;
    const beforeAudits = (await db().prepare("SELECT COUNT(*) AS count FROM access_audit_events WHERE action='simulation.test_order_created'").get() as { count: number }).count;
    const base = { branchId: "development-branch-01", customerLabel: "Tester", customerEmail: "tester@example.test", outcome: "succeeded", idempotencyKey: randomUUID() };
    const invalid = [
      { ...base, customerLabel: " " },
      { ...base, customerEmail: "tester@example.com" },
      { ...base, priceZarCents: 1 },
    ];
    for (const body of invalid) {
      expect((await createOrder(request("/api/dev/simulation/checkout", customer, "POST", body))).status).toBe(400);
    }
    expect((await db().prepare("SELECT COUNT(*) AS count FROM local_simulation_orders").get() as { count: number }).count).toBe(beforeOrders);
    expect((await db().prepare("SELECT COUNT(*) AS count FROM access_audit_events WHERE action='simulation.test_order_created'").get() as { count: number }).count).toBe(beforeAudits);
  });

  it("persists every outcome once and limits consolidated inspection to head office", async () => {
    const initialBasket = await putBasket(request("/api/dev/simulation/basket", customer, "PUT", {
      branchId: "development-branch-01", lines: [{ productId: "demo-nk-t-shirt", quantity: 2 }],
    }));
    expect(initialBasket.status).toBe(200);
    const failedPayload = { branchId: "development-branch-01", customerLabel: "Local Tester", customerEmail: "tester@example.test", outcome: "failed", idempotencyKey: randomUUID() };
    const failed = await createOrder(request("/api/dev/simulation/checkout", customer, "POST", failedPayload));
    expect(failed.status).toBe(201);
    const failedRecord = (await failed.json()) as { order: { id: string; status: string }; duplicate: boolean };
    expect(failedRecord.order.status).toBe("simulated_failure");
    expect((await createOrder(request("/api/dev/simulation/checkout", customer, "POST", failedPayload))).status).toBe(200);
    const conflict = await createOrder(request("/api/dev/simulation/checkout", customer, "POST", { ...failedPayload, outcome: "succeeded" }));
    expect(conflict.status).toBe(409);
    expect((await managementOrders(request("/api/dev/management/simulation/orders", customer))).status).toBe(403);

    for (const outcome of ["succeeded", "cancelled"] as const) {
      await putBasket(request("/api/dev/simulation/basket", customer, "PUT", { branchId: "development-branch-01", lines: [{ productId: "demo-nk-t-shirt", quantity: 1 }] }));
      const response = await createOrder(request("/api/dev/simulation/checkout", customer, "POST", {
        branchId: "development-branch-01", customerLabel: "Local Tester", customerEmail: "tester@example.test", outcome, idempotencyKey: randomUUID(),
      }));
      expect(response.status).toBe(201);
      expect((await response.json() as { order: { paymentOutcome: string } }).order.paymentOutcome).toBe(outcome);
    }

    const report = await managementOrders(request("/api/dev/management/simulation/orders", office));
    expect(report.status).toBe(200);
    const orders = (await report.json() as { orders: Array<{ id: string; status: string; paymentOutcome: string; lines: Array<{ name: string; quantity: number }> }> }).orders;
    expect(orders).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: failedRecord.order.id, status: "simulated_failure", paymentOutcome: "failed", lines: [expect.objectContaining({ name: "T-shirt", quantity: 2 })] }),
      expect.objectContaining({ status: "simulated_success", paymentOutcome: "succeeded" }),
      expect.objectContaining({ status: "simulated_cancelled", paymentOutcome: "cancelled" }),
    ]));
    expect((await db().prepare("SELECT COUNT(*) AS count FROM local_simulation_orders").get() as { count: number }).count).toBe(3);
    expect((await db().prepare("SELECT COUNT(*) AS count FROM access_audit_events WHERE action='simulation.test_order_created'").get() as { count: number }).count).toBe(3);
  });

  it("denies anonymous and non-head-office reads and disables simulation APIs in production", async () => {
    expect((await getBasket(request("/api/dev/simulation/basket?branchId=development-branch-01"))).status).toBe(401);
    expect((await managementOrders(request("/api/dev/management/simulation/orders", otherCustomer))).status).toBe(403);
    vi.stubEnv("NODE_ENV", "production");
    expect((await getBasket(request("/api/dev/simulation/basket?branchId=development-branch-01", customer))).status).toBe(404);
    expect((await managementOrders(request("/api/dev/management/simulation/orders", office))).status).toBe(404);
    vi.stubEnv("NODE_ENV", "development");
  });
});
