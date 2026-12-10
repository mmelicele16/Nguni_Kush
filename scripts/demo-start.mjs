// Entry point for the hosted CLIENT DEMO (see docs/CLIENT_DEMO_HOSTING.md).
//
// Fails closed: it refuses to start unless the operator has explicitly opted in
// and supplied a persistent database path and demo passwords. It then makes sure
// the schema, synthetic seed data and two clearly named demo accounts exist, and
// starts the production server. No real payment processor, courier or customer
// data is connected.
import { spawn } from "node:child_process";
import { randomBytes, randomUUID, scrypt as scryptCallback } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { getDevelopmentDatabase } from "../src/data/sqlite/sqlite-core.mjs";

const env = process.env;
const problems = [];
if (env.NODE_ENV !== "production") problems.push("NODE_ENV must be 'production'.");
if (env.NGUNI_KUSH_CLIENT_DEMO !== "enabled") problems.push("NGUNI_KUSH_CLIENT_DEMO must be exactly 'enabled'.");
if (!env.NGUNI_KUSH_DB_PATH || env.NGUNI_KUSH_DB_PATH === ":memory:") problems.push("NGUNI_KUSH_DB_PATH must point at a file on a persistent volume.");
if (!env.NGUNI_KUSH_MEDIA_PATH) problems.push("NGUNI_KUSH_MEDIA_PATH must point at a directory on a persistent volume.");
const demoAccounts = [
  { username: env.DEMO_CUSTOMER_USERNAME || "demo-customer", displayName: "Client demo customer", roleId: "customer-preview", password: env.DEMO_CUSTOMER_PASSWORD, variable: "DEMO_CUSTOMER_PASSWORD" },
  { username: env.DEMO_REVIEWER_USERNAME || "demo-reviewer", displayName: "Client demo head-office reviewer", roleId: "head-office-reviewer", password: env.DEMO_REVIEWER_PASSWORD, variable: "DEMO_REVIEWER_PASSWORD" },
];
for (const account of demoAccounts) {
  if (!account.password || account.password.length < 14 || account.password.length > 256) problems.push(`${account.variable} must be set to a password of at least 14 characters.`);
  if (account.username.length < 3 || account.username.length > 64) problems.push(`Username for ${account.variable} must be 3-64 characters.`);
}
if (demoAccounts[0].username.toLowerCase() === demoAccounts[1].username.toLowerCase()) problems.push("The two demo usernames must differ.");
if (problems.length) {
  console.error("Refusing to start the client demo:\n - " + problems.join("\n - "));
  process.exit(1);
}

const derive = (password, salt) => new Promise((resolvePromise, reject) => scryptCallback(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) => error ? reject(error) : resolvePromise(key)));

mkdirSync(dirname(resolve(env.NGUNI_KUSH_DB_PATH)), { recursive: true });
mkdirSync(resolve(env.NGUNI_KUSH_MEDIA_PATH), { recursive: true });
const db = getDevelopmentDatabase(); // applies forward-only migrations and the labelled synthetic seed
const now = new Date().toISOString();
for (const account of demoAccounts) {
  if (db.prepare("SELECT 1 FROM local_identities WHERE username=? COLLATE NOCASE").get(account.username)) {
    console.log(`Demo account ${account.username} already exists; its password and role were not changed.`);
    continue;
  }
  if (!db.prepare("SELECT 1 FROM access_roles WHERE id=?").get(account.roleId)) throw new Error(`Required role is missing: ${account.roleId}`);
  const salt = randomBytes(16);
  const key = await derive(account.password, salt);
  const id = randomUUID();
  db.exec("BEGIN IMMEDIATE;");
  try {
    db.prepare("INSERT INTO local_identities(id,staff_id,username,display_name,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES(?,NULL,?,?,?,?,?,'active',?,?)")
      .run(id, account.username, account.displayName, key.toString("hex"), salt.toString("hex"), JSON.stringify({ N: 32768, r: 8, p: 1 }), now, now);
    db.prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES(?,?,?)").run(id, account.roleId, now);
    db.prepare("INSERT INTO access_audit_events(subject_identity_id,staff_id,branch_id,action,occurred_at,details_json) VALUES(?,?,?,?,?,?)")
      .run(id, null, null, "identity.client_demo_provisioned", now, JSON.stringify({ roleId: account.roleId, developmentFixture: true }));
    db.exec("COMMIT;");
    console.log(`Created demo account ${account.username} (${account.roleId}).`);
  } catch (error) { db.exec("ROLLBACK;"); throw error; }
}
db.close?.();

const port = env.PORT || "3000";
const nextCli = resolve("node_modules/next/dist/bin/next");
const server = spawn(process.execPath, [nextCli, "start", "--hostname", "0.0.0.0", "--port", port], { env, stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.kill(signal));
server.once("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
