import { randomBytes, randomUUID, scrypt as scryptCallback } from "node:crypto";
import { getDevelopmentDatabase } from "../src/data/sqlite/sqlite-core.mjs";
import { saveLocalCredentials } from "./local-credential-vault.mjs";

if (process.env.NODE_ENV !== "development") {
  console.error("Refusing to provision accounts unless NODE_ENV=development.");
  process.exit(1);
}
const derive = (password, salt) => new Promise((resolve, reject) => scryptCallback(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) => error ? reject(error) : resolve(key)));
const db = getDevelopmentDatabase();
const definitions = [
  { username: "customer@ngunikush.test", displayName: "Local customer preview", roleId: "customer-preview" },
  { username: "client@ngunikush.test", displayName: "Local read-only review preview", roleId: "read-only-auditor" },
  { username: "store@ngunikush.test", displayName: "Local branch operations preview", roleId: "branch-operator", branchId: "development-branch-01" },
  { username: "admin@ngunikush.test", displayName: "Local system administration preview", roleId: "system-administrator" },
  { username: "headoffice@ngunikush.test", displayName: "Local head-office preview", roleId: "head-office-administrator" },
];
const now = new Date().toISOString();
const generated = [];
for (const definition of definitions) {
  if (db.prepare("SELECT 1 FROM local_identities WHERE username=? COLLATE NOCASE").get(definition.username)) {
    console.log(`Skipped ${definition.username}: account already exists; password and roles were not changed.`);
    continue;
  }
  if (!db.prepare("SELECT 1 FROM access_roles WHERE id=?").get(definition.roleId)) throw new Error(`Required local role is missing: ${definition.roleId}`);
  if (definition.branchId && !db.prepare("SELECT 1 FROM branches WHERE id=?").get(definition.branchId)) throw new Error("The development branch fixture is missing.");
  const password = randomBytes(36).toString("base64url");
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  const identityId = randomUUID();
  generated.push({ ...definition, id: identityId, staffId: definition.branchId ? `local-preview-${identityId}` : null, password, salt: salt.toString("hex"), hash: key.toString("hex") });
}
if (generated.length) {
  try {
    const path = saveLocalCredentials(Object.fromEntries(generated.map(({ username, password }) => [username, password])));
    db.exec("BEGIN IMMEDIATE;");
    try {
      for (const account of generated) {
        if (account.staffId) db.prepare("INSERT INTO staff_members(id,staff_identifier,display_name,email,phone,job_title,status,created_at,updated_at) VALUES(?,?,?,?,?,'Local preview only','active',?,?)").run(account.staffId, `LOCAL-${account.id.slice(0,8)}`, account.displayName, "", "", now, now);
        db.prepare("INSERT INTO local_identities(id,staff_id,username,display_name,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'active',?,?)")
          .run(account.id, account.staffId, account.username, account.displayName, account.hash, account.salt, JSON.stringify({ N: 32768, r: 8, p: 1 }), now, now);
        db.prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES(?,?,?)").run(account.id, account.roleId, now);
        if (account.staffId) db.prepare("INSERT INTO branch_memberships(staff_id,branch_id,assigned_at) VALUES(?,?,?)").run(account.staffId, account.branchId, now);
        db.prepare("INSERT INTO access_audit_events(subject_identity_id,staff_id,branch_id,action,occurred_at,details_json) VALUES(?,?,?,?,?,?)").run(account.id, account.staffId, account.branchId ?? null, "identity.local_preview_provisioned", now, JSON.stringify({ roleId: account.roleId, developmentFixture: true }));
      }
      db.exec("COMMIT;");
    } catch (error) { db.exec("ROLLBACK;"); throw error; }
    console.log(`Provisioned ${generated.length} new local identities. Credentials are encrypted for this Windows user and stored in the ignored local folder.`);
    console.log(`Retrieve them once with: npm run db:retrieve-credentials`);
    console.log(`Protected local bundle: ${path}`);
  } catch (error) {
    console.error("Provisioning did not complete; no new accounts were committed unless the database commit itself succeeded just before an unexpected process failure.");
    console.error("The generated credentials will not be printed. Inspect the local provisioning state before retrying.");
    console.error(error instanceof Error ? error.message : "Credential vault error.");
    process.exitCode = 1;
  }
} else console.log("No new credentials were generated.");
