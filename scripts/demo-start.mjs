// Entry point for the hosted CLIENT DEMO (see docs/CLIENT_DEMO_HOSTING.md).
//
// Fails closed: it refuses to start unless the operator has explicitly opted in
// and supplied a persistent database path and demo passwords. It then makes sure
// the schema, synthetic seed data and two clearly named demo accounts exist, and
// starts the production server. No real payment processor, courier or customer
// data is connected.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { getDevelopmentDatabase } from "../src/data/sqlite/sqlite-core.mjs";
import { provisionDemoAccounts, readDemoAccounts } from "./demo-accounts.mjs";

const env = process.env;
const problems = [];
if (env.NODE_ENV !== "production") problems.push("NODE_ENV must be 'production'.");
if (env.NGUNI_KUSH_CLIENT_DEMO !== "enabled") problems.push("NGUNI_KUSH_CLIENT_DEMO must be exactly 'enabled'.");
const hostedDatabase = Boolean(env.NGUNI_KUSH_DB_URL);
if (hostedDatabase ? !env.NGUNI_KUSH_DB_AUTH_TOKEN : !env.NGUNI_KUSH_DB_PATH || env.NGUNI_KUSH_DB_PATH === ":memory:") problems.push("Set NGUNI_KUSH_DB_URL and NGUNI_KUSH_DB_AUTH_TOKEN for a hosted database, or NGUNI_KUSH_DB_PATH to a file on a persistent volume.");
if (!hostedDatabase && !env.NGUNI_KUSH_MEDIA_PATH) problems.push("NGUNI_KUSH_MEDIA_PATH must point at a directory on a persistent volume.");
const [demoAccounts, accountProblems] = readDemoAccounts(env);
problems.push(...accountProblems);
if (problems.length) {
  console.error("Refusing to start the client demo:\n - " + problems.join("\n - "));
  process.exit(1);
}

if (!hostedDatabase) {
  mkdirSync(dirname(resolve(env.NGUNI_KUSH_DB_PATH)), { recursive: true });
  mkdirSync(resolve(env.NGUNI_KUSH_MEDIA_PATH), { recursive: true });
}
env.NGUNI_KUSH_DB_SETUP ??= "runtime"; // a long-lived server applies pending migrations itself
const db = getDevelopmentDatabase(); // applies forward-only migrations and the labelled synthetic seed
await db.prepare("SELECT 1").get();
await provisionDemoAccounts(db, demoAccounts);

const port = env.PORT || "3000";
const nextCli = resolve("node_modules/next/dist/bin/next");
const server = spawn(process.execPath, [nextCli, "start", "--hostname", "0.0.0.0", "--port", port], { env, stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.kill(signal));
server.once("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
