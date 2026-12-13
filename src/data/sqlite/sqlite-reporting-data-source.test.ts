// @vitest-environment node
import { openDatabase } from "@/data/sqlite/database.mjs";
import { describe, expect, it } from "vitest";
import { applyMigrations, seedDevelopmentDatabase } from "./sqlite-core.mjs";
import { SqliteReportingDataSource } from "./sqlite-reporting-data-source";
import { LocalReportingService } from "@/server/reporting";
import { parseReportFilters } from "@/features/reporting/domain/filters";
import type { LocalPrincipal } from "@/features/identity/domain/permissions";

async function fixture() {
  const db=await openDatabase({ kind: "memory", url: ":memory:", label: ":memory:" });await applyMigrations(db);await seedDevelopmentDatabase(db);
  const now=new Date().toISOString(),staffId="test-staff-one",identityId="test-identity-one",recordId="test-compliance-one";
  await db.prepare("INSERT INTO staff_members(id,staff_identifier,display_name,status,created_at,updated_at) VALUES(?,?,?,'active',?,?)").run(staffId,"TEST-STAFF-ONE","Synthetic reporting test person",now,now);
  await db.prepare("INSERT INTO local_identities(id,staff_id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at,display_name) VALUES(?,?,?,'x','x','{}','active',?,?,?)").run(identityId,staffId,"reporting-test",now,now,"Synthetic reporting tester");
  await db.prepare("INSERT INTO branch_memberships(staff_id,branch_id,assigned_at) VALUES(?,?,?)").run(staffId,"development-branch-01",now);
  await db.prepare("INSERT INTO internal_content_records(id,scope,branch_id,title,body,status,created_at,updated_at) VALUES(?, 'branch', ?, ?, 'Local synthetic test only', 'draft', ?, ?)").run("test-content-one","development-branch-01","Synthetic internal reporting record",now,now);
  const future=new Date(Date.now()+5*86400000).toISOString().slice(0,10);
  await db.prepare("INSERT INTO compliance_records(id,scope,branch_id,title,state,review_date,created_at,updated_at) VALUES(?, 'branch', ?, ?, 'submitted', ?, ?, ?)").run(recordId,"development-branch-01","Synthetic reporting governance item",future,now,now);
  return {db,source:new SqliteReportingDataSource(db),identityId,recordId,future};
}
const headOffice:LocalPrincipal={identityId:"test-ho",username:"test-ho",displayName:"Synthetic HO",staffId:null,roleIds:["head-office-administrator"],branchIds:[],permissions:["reporting.read","branch.read"]};
const branchUser:LocalPrincipal={identityId:"test-branch",username:"test-branch",displayName:"Synthetic manager",staffId:"test-staff-one",roleIds:["branch-manager"],branchIds:["development-branch-01"],permissions:["branch.read","staff.read","content.read","media.read","activity.read"]};

describe("SQLite reporting",()=>{
  it("derives dashboard metrics from current persisted local records",async ()=>{
    const {db,source,identityId}=await fixture();
    expect((await source.headOfficeDashboard(identityId)).metrics.find(x=>x.id==="active-staff")?.value).toBe(1);
    expect((await source.headOfficeDashboard(identityId)).metrics.find(x=>x.id==="content")?.value).toBe(1);
    const branch=(await source.branchDashboard("development-branch-01",identityId))!;
    expect(branch.metrics.find(x=>x.id==="staff")?.value).toBe(1);
    expect(branch.metrics.find(x=>x.id==="pending")?.value).toBe(1);
    expect((await source.branchDashboard("development-branch-02",identityId))?.staff).toHaveLength(0);
    await db.prepare("UPDATE staff_members SET status='inactive' WHERE id=?").run("test-staff-one");
    expect((await source.headOfficeDashboard(identityId)).metrics.find(x=>x.id==="active-staff")?.value).toBe(0);
    await db.close();
  });
  it("filters reports by branch, status and UTC calendar date, then paginates in stable order",async ()=>{
    const {db,source,future}=await fixture();
    const date=new Date().toISOString().slice(0,10), base=parseReportFilters(new URLSearchParams(`report=deadlines&branchId=development-branch-01&status=review&from=${date}&to=${future}&page=1&pageSize=1`));
    expect("value" in base).toBe(true);if(!("value" in base)){await db.close();return;}
    const result=await source.report(base.value);expect(result.total).toBe(1);expect(result.rows[0]).toMatchObject({branchId:"development-branch-01",status:"review",detail:`review date · submitted`});
    const admin=parseReportFilters(new URLSearchParams("report=staff&pageSize=25"));if("value" in admin){for(let i=0;i<120;i++)await db.prepare("INSERT INTO staff_members(id,staff_identifier,display_name,status,created_at,updated_at) VALUES(?,?,?,'active',?,?)").run(`bulk-test-${i}`,`BULK-TEST-${i}`,`Synthetic bulk report row ${i}`,date,date);const page1=await source.report(admin.value);const page5=await source.report({...admin.value,page:5});expect(page1.total).toBe(121);expect(page1.rows).toHaveLength(25);expect(page5.rows).toHaveLength(21);expect(page1.rows[0].id).not.toBe(page5.rows[0].id);}
    await db.close();
  });
  it("enforces branch scope and separates branch dashboard visibility by permission",async ()=>{
    const {db,source,identityId}=await fixture(),service=new LocalReportingService(source);const now=new Date().toISOString();await db.prepare("INSERT INTO local_identities(id,staff_id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at,display_name) VALUES('test-ho',NULL,'test-ho','x','x','{}','active',?,?,?)").run(now,now,"Synthetic HO");
    expect((await service.branch(branchUser,"development-branch-01"))?.metrics.map(x=>x.id)).not.toContain("pending");
    expect((await service.branch(branchUser,"development-branch-01"))?.metrics.map(x=>x.id)).not.toContain("unread");
    expect((await service.branch(branchUser,"development-branch-01"))?.staff).toHaveLength(1);
    await expect((async ()=>await service.branch(branchUser,"development-branch-02"))()).rejects.toThrow("Branch workspace is unavailable");
    await expect((async ()=>await service.headOffice(branchUser))()).rejects.toThrow("Reporting is unavailable");
    const unauthorizedFilters=parseReportFilters(new URLSearchParams("report=deadlines"));
    if("value" in unauthorizedFilters) await expect((async ()=>await service.report(branchUser,unauthorizedFilters.value))()).rejects.toThrow("Head-office reporting permission is required");
    const exportFilters=parseReportFilters(new URLSearchParams("report=deadlines"));
    if("value" in exportFilters) await service.export(headOffice,exportFilters.value);
    expect((await db.prepare("SELECT COUNT(*) n FROM access_audit_events WHERE action='report.csv_export'").get() as {n:number}).n).toBe(1);
    expect((await source.headOfficeDashboard(identityId)).generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    await db.close();
  });
});
