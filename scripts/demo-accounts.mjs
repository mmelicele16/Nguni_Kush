// Shared by scripts/demo-start.mjs (container hosting) and scripts/demo-provision.mjs
// (one-off setup against a hosted database). Creates the two clearly named
// client-demo accounts if they do not exist. It never changes an existing
// account's password or role.
import { randomBytes, randomUUID, scrypt as scryptCallback } from "node:crypto";

const SCRYPT = { N: 32768, r: 8, p: 1 };
const derive = (password, salt) => new Promise((resolvePromise, reject) => scryptCallback(password, salt, 64, { ...SCRYPT, maxmem: 64 * 1024 * 1024 }, (error, key) => error ? reject(error) : resolvePromise(key)));

/** Reads the demo accounts from the environment and returns [accounts, problems]. */
export function readDemoAccounts(env) {
  const problems = [];
  const accounts = [
    { username: env.DEMO_CUSTOMER_USERNAME || "demo-customer", displayName: "Client demo customer", roleId: "customer-preview", password: env.DEMO_CUSTOMER_PASSWORD, variable: "DEMO_CUSTOMER_PASSWORD" },
    { username: env.DEMO_REVIEWER_USERNAME || "demo-reviewer", displayName: "Client demo head-office reviewer", roleId: "head-office-reviewer", password: env.DEMO_REVIEWER_PASSWORD, variable: "DEMO_REVIEWER_PASSWORD" },
  ];
  for (const account of accounts) {
    if (!account.password || account.password.length < 14 || account.password.length > 256) problems.push(`${account.variable} must be set to a password of at least 14 characters.`);
    if (account.username.length < 3 || account.username.length > 64) problems.push(`Username for ${account.variable} must be 3-64 characters.`);
  }
  if (accounts[0].username.toLowerCase() === accounts[1].username.toLowerCase()) problems.push("The two demo usernames must differ.");
  return [accounts, problems];
}

/** Creates any missing demo account. @param db an application database (getDevelopmentDatabase()) */
export async function provisionDemoAccounts(db, accounts) {
  const now = new Date().toISOString();
  for (const account of accounts) {
    if (await db.prepare("SELECT 1 FROM local_identities WHERE username=? COLLATE NOCASE").get(account.username)) {
      console.log(`Demo account ${account.username} already exists; its password and role were not changed.`);
      continue;
    }
    if (!await db.prepare("SELECT 1 FROM access_roles WHERE id=?").get(account.roleId)) throw new Error(`Required role is missing: ${account.roleId}`);
    const salt = randomBytes(16);
    const key = await derive(account.password, salt);
    const id = randomUUID();
    await db.transaction(async () => {
      await db.prepare("INSERT INTO local_identities(id,staff_id,username,display_name,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES(?,NULL,?,?,?,?,?,'active',?,?)")
        .run(id, account.username, account.displayName, key.toString("hex"), salt.toString("hex"), JSON.stringify(SCRYPT), now, now);
      await db.prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES(?,?,?)").run(id, account.roleId, now);
      await db.prepare("INSERT INTO access_audit_events(subject_identity_id,staff_id,branch_id,action,occurred_at,details_json) VALUES(?,?,?,?,?,?)")
        .run(id, null, null, "identity.client_demo_provisioned", now, JSON.stringify({ roleId: account.roleId, developmentFixture: true }));
    });
    console.log(`Created demo account ${account.username} (${account.roleId}).`);
  }
}
