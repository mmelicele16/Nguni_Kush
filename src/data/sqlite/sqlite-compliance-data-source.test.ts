// @vitest-environment node
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync,rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe,expect,it } from "vitest";
import { applyMigrations,seedDevelopmentDatabase } from "./sqlite-core.mjs";
import { SqliteComplianceDataSource } from "./sqlite-compliance-data-source";
import type { ComplianceRecordInput } from "@/features/compliance/domain/models";

const input:ComplianceRecordInput={scope:"branch",branchId:"development-branch-01",categoryId:null,title:"Synthetic governance test record",requirementDescription:"Test-only fixture",responsibleStaffId:null,issuingAuthority:"",referenceIdentifier:"",issueDate:"",expiryDate:"",reviewDate:"",internalNotes:""};
function identity(db:DatabaseSync,id:string,username:string,role:string){const now=new Date().toISOString();db.prepare("INSERT INTO local_identities(id,staff_id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at,display_name) VALUES(?,NULL,?,'x','x','{}','active',?,?,?)").run(id,username,now,now,username);db.prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES(?,?,?)").run(id,role,now);}
describe("local compliance SQLite adapter",()=>{
 it("migrates, enforces workflow transitions, appends history, and preserves records after reopen",async ()=>{
  const directory=mkdtempSync(join(tmpdir(),"nguni-compliance-test-")),path=join(directory,"test.sqlite");let db=new DatabaseSync(path);await applyMigrations(db);await seedDevelopmentDatabase(db);expect(db.prepare("SELECT MAX(version) AS n FROM schema_migrations").get()).toEqual({n: 17});identity(db,"creator","creator-test","branch-manager");identity(db,"reviewer","reviewer-test","head-office-reviewer");
  let source=new SqliteComplianceDataSource(db),record=await source.create(input,"creator");expect(record.state).toBe("draft");expect(record.version).toBe(1);
  expect(async ()=>await source.transition(record.id,"internally_accepted","reviewer","approved",null,1)).toThrow("INVALID_TRANSITION");
  record=(await source.transition(record.id,"submit","creator","",null,record.version))!;expect(record.state).toBe("submitted");
  record=(await source.transition(record.id,"assign","reviewer","", "reviewer",record.version))!;
  record=(await source.transition(record.id,"under_review","reviewer","",null,record.version))!;
  expect(async ()=>await source.transition(record.id,"internally_accepted","creator","Self decision",null,record.version)).toThrow("SELF_REVIEW");
  record=(await source.transition(record.id,"changes_requested","reviewer","Provide the missing client-supplied reference.",null,record.version))!;expect(record.state).toBe("changes_requested");
  const history=await source.history(record.id);expect(history.revisions).toHaveLength(5);expect(history.reviews).toHaveLength(4);expect(history.audit).toHaveLength(5);
  const version=record.version;db.close();db=new DatabaseSync(path);await applyMigrations(db);source=new SqliteComplianceDataSource(db);expect((await source.get(record.id))?.version).toBe(version);expect((await source.get(record.id))?.state).toBe("changes_requested");db.close();rmSync(directory,{recursive:true,force:true});
 });
 it("keeps approval and audit history append-only",async ()=>{const db=new DatabaseSync(":memory:");await applyMigrations(db);await seedDevelopmentDatabase(db);identity(db,"actor","actor-test","system-administrator");const record=await new SqliteComplianceDataSource(db).create(input,"actor"),now=new Date().toISOString();db.prepare("INSERT INTO compliance_review_events(record_id,actor_identity_id,action,from_state,to_state,reason,occurred_at) VALUES(?,?,?,?,?,?,?)").run(record.id,"actor","submit","draft","submitted","",now);expect(()=>db.prepare("UPDATE compliance_review_events SET reason='changed'").run()).toThrow("append-only");expect(()=>db.prepare("DELETE FROM compliance_audit_events WHERE record_id=?").run(record.id)).toThrow("append-only");db.close();});
 it("creates persistent date notifications once per due date and recipient",async ()=>{const db=new DatabaseSync(":memory:");await applyMigrations(db);await seedDevelopmentDatabase(db);identity(db,"date-reviewer","date-reviewer","head-office-reviewer");const date=new Date(Date.now()+2*86400000).toISOString().slice(0,10),source=new SqliteComplianceDataSource(db);await source.create({...input,reviewDate:date,expiryDate:date},"date-reviewer");expect(await source.notifications("date-reviewer")).toHaveLength(2);expect(await source.notifications("date-reviewer")).toHaveLength(2);expect((db.prepare("SELECT COUNT(*) AS n FROM compliance_notifications WHERE recipient_identity_id='date-reviewer'").get() as {n:number}).n).toBe(2);db.close();});
});
