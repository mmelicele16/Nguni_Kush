// One-off setup for a HOSTED client demo database (for example Turso on Vercel).
//
// Run it from a computer you control, with the hosted database and the two demo
// passwords in the environment. It applies the forward-only migrations, the
// labelled synthetic seed and the two demo accounts, then exits. It is safe to
// run again: existing accounts are left unchanged.
//
//   NGUNI_KUSH_DB_URL=libsql://...  NGUNI_KUSH_DB_AUTH_TOKEN=...
//   DEMO_CUSTOMER_PASSWORD=...      DEMO_REVIEWER_PASSWORD=...
//   node scripts/demo-provision.mjs
// A hosted database is normally set up out of band; this script is that step.
process.env.NGUNI_KUSH_DB_SETUP = "runtime";
const { getDevelopmentDatabase } = await import("../src/data/sqlite/sqlite-core.mjs");
const { provisionDemoAccounts, readDemoAccounts } = await import("./demo-accounts.mjs");

const env = process.env;
const problems = [];
if (!env.NGUNI_KUSH_DB_URL) problems.push("NGUNI_KUSH_DB_URL must be set to the hosted database URL.");
if (!env.NGUNI_KUSH_DB_AUTH_TOKEN) problems.push("NGUNI_KUSH_DB_AUTH_TOKEN must be set.");
const [accounts, accountProblems] = readDemoAccounts(env);
problems.push(...accountProblems);
if (problems.length) {
  console.error("Cannot provision the client demo database:\n - " + problems.join("\n - "));
  process.exit(1);
}
const db = getDevelopmentDatabase(); // waits for migrations and the synthetic seed on first use
await db.prepare("SELECT 1").get();
await provisionDemoAccounts(db, accounts);
console.log("Hosted demo database is ready.");
process.exit(0);
