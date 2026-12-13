// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { openLocalDatabase } from "@/data/sqlite/database.mjs";
import { mkdtempSync } from "node:fs";
import { removeDirectory } from "@/test-support/remove-directory";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyMigrations, seedDevelopmentDatabase } from "./sqlite-core.mjs";

const temporaryDirectories: string[] = [];
afterEach(() => { for (const directory of temporaryDirectories.splice(0)) removeDirectory(directory); });

describe("local identity SQLite migration", () => {
  it("preserves staff, membership, role assignment, and audit records when the database is reopened", async () => {
    const directory=mkdtempSync(join(tmpdir(),"nguni-kush-identity-"));temporaryDirectories.push(directory);
    const path=join(directory,"identity.sqlite");const now=new Date().toISOString();
    let database=await openLocalDatabase(path);await applyMigrations(database);await seedDevelopmentDatabase(database);
    await database.prepare("INSERT INTO staff_members(id,staff_identifier,display_name,status,created_at,updated_at) VALUES(?,?,?,?,?,?)").run("local-test-staff","TEST-LOCAL-01","Synthetic test staff","active",now,now);
    await database.prepare("INSERT INTO local_identities(id,staff_id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").run("local-test-identity","local-test-staff","synthetic-test-user","test-verifier","test-salt",'{"N":32768,"r":8,"p":1}',"active",now,now);
    await database.prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES(?,?,?)").run("local-test-identity","branch-operator",now);
    await database.prepare("INSERT INTO branch_memberships(staff_id,branch_id,assigned_at) VALUES(?,?,?)").run("local-test-staff","development-branch-01",now);
    await database.prepare("INSERT INTO access_audit_events(subject_identity_id,staff_id,action,occurred_at) VALUES(?,?,?,?)").run("local-test-identity","local-test-staff","test.record_created",now);
    await database.close();

    database=await openLocalDatabase(path);await applyMigrations(database);
    expect(await database.prepare("SELECT display_name FROM staff_members WHERE id=?").get("local-test-staff")).toEqual({display_name:"Synthetic test staff"});
    expect(await database.prepare("SELECT role_id FROM identity_role_assignments WHERE identity_id=?").get("local-test-identity")).toEqual({role_id:"branch-operator"});
    expect(await database.prepare("SELECT branch_id FROM branch_memberships WHERE staff_id=? AND revoked_at IS NULL").get("local-test-staff")).toEqual({branch_id:"development-branch-01"});
    expect(await database.prepare("SELECT action FROM access_audit_events WHERE staff_id=?").get("local-test-staff")).toEqual({action:"test.record_created"});
    expect(await database.prepare("SELECT version FROM schema_migrations ORDER BY version").all()).toEqual([{version:1},{version:2},{version:3},{version:4},{version:5},{version:6},{version:7},{version:8},{version:9},{version:10},{version:11},{version:12},{version:13},{version:14},{version:15},{version:16},{ version: 17 }, { version: 18 }, { version: 19 }]);
    await database.close();
  });
});
