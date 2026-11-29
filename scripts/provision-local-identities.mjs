import { randomBytes, randomUUID, scrypt as scryptCallback } from "node:crypto";
import { getDevelopmentDatabase } from "../src/data/sqlite/sqlite-core.mjs";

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
  const staffId = definition.branchId ? `local-preview-${identityId}` : null;
  db.exec("BEGIN IMMEDIATE;");
  try {
    if (staffId) db.prepare("INSERT INTO staff_members(id,staff_identifier,display_name,email,phone,job_title,status,created_at,updated_at) VALUES(?,?,?,?,?,'Local preview only','active',?,?)").run(staffId, `LOCAL-${identityId.slice(0,8)}`, definition.displayName, "", "", now, now);
    db.prepare("INSERT INTO local_identities(id,staff_id,username,display_name,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'active',?,?)")
      .run(identityId, staffId, definition.username, definition.displayName, key.toString("hex"), salt.toString("hex"), JSON.stringify({ N: 32768, r: 8, p: 1 }), now, now);
    db.prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES(?,?,?)").run(identityId, definition.roleId, now);
    if (staffId) db.prepare("INSERT INTO branch_memberships(staff_id,branch_id,assigned_at) VALUES(?,?,?)").run(staffId, definition.branchId, now);
    db.prepare("INSERT INTO access_audit_events(subject_identity_id,staff_id,branch_id,action,occurred_at,details_json) VALUES(?,?,?,?,?,?)").run(identityId, staffId, definition.branchId ?? null, "identity.local_preview_provisioned", now, JSON.stringify({ roleId: definition.roleId, developmentFixture: true }));
    db.exec("COMMIT;");
  } catch (error) { db.exec("ROLLBACK;"); throw error; }
  generated.push({ username: definition.username, password });
}
if (generated.length) {
  console.log("New local development credentials (shown once; copy to a private password manager now):");
  for (const credential of generated) console.log(`${credential.username}\t${credential.password}`);
} else console.log("No new credentials were generated.");
