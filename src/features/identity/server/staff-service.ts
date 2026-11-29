import { randomUUID, randomBytes, scrypt as scryptCallback } from "node:crypto";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import type { LocalPrincipal } from "../domain/permissions";

type Staff = { id: string; staffIdentifier: string; displayName: string; email: string; phone: string; jobTitle: string; status: "active" | "inactive" | "archived"; accountStatus: "not_provisioned" | "active" | "disabled"; username: string | null; branchIds: string[]; roleIds: string[]; createdAt: string; updatedAt: string };
type StaffRow = { id: string; staff_identifier: string; display_name: string; email: string; phone: string; job_title: string; status: Staff["status"]; created_at: string; updated_at: string; account_status?: Staff["accountStatus"]; username?: string | null };
const db = () => getDevelopmentDatabase();
function audit(principal: LocalPrincipal, action: string, staffId: string, details: Record<string, unknown> = {}, branchId: string | null = null) {
  db().prepare("INSERT INTO access_audit_events(actor_identity_id,subject_identity_id,staff_id,branch_id,action,occurred_at,details_json) VALUES(?,?,?,?,?,?,?)")
    .run(principal.identityId, null, staffId, branchId, action, new Date().toISOString(), JSON.stringify(details));
}
function map(row: StaffRow): Staff {
  const branchIds = db().prepare("SELECT branch_id FROM branch_memberships WHERE staff_id=? AND revoked_at IS NULL ORDER BY branch_id").all(row.id) as Array<{branch_id:string}>;
  const roles = db().prepare("SELECT a.role_id FROM identity_role_assignments a JOIN local_identities i ON i.id=a.identity_id WHERE i.staff_id=? ORDER BY a.role_id").all(row.id) as Array<{role_id:string}>;
  const identity = db().prepare("SELECT username,status FROM local_identities WHERE staff_id=?").get(row.id) as {username:string;status:"active"|"disabled"}|undefined;
  return { id: row.id, staffIdentifier: row.staff_identifier, displayName: row.display_name, email: row.email, phone: row.phone, jobTitle: row.job_title, status: row.status, accountStatus: identity?.status ?? "not_provisioned", username: identity?.username ?? null, branchIds: branchIds.map((item) => item.branch_id), roleIds: roles.map((item) => item.role_id), createdAt: row.created_at, updatedAt: row.updated_at };
}
const select = `SELECT s.* FROM staff_members s`;
export function listStaff(search = "", status: string | null = null): Staff[] {
  const term = `%${search.replace(/[\\%_]/g,"\\$&")}%`;
  const rows = db().prepare(`${select} WHERE (s.display_name LIKE ? ESCAPE '\\' OR s.staff_identifier LIKE ? ESCAPE '\\' OR s.email LIKE ? ESCAPE '\\' OR s.job_title LIKE ? ESCAPE '\\') AND (? IS NULL OR s.status=?) ORDER BY s.display_name COLLATE NOCASE`).all(term,term,term,term,status,status) as StaffRow[];
  return rows.map(map);
}
export function getStaff(id: string): Staff | null {
  const row = db().prepare(`${select} WHERE s.id=?`).get(id) as StaffRow|undefined;
  return row ? map(row) : null;
}
export function createStaff(input: Record<string,string>, principal: LocalPrincipal): Staff {
  const id = randomUUID(); const now = new Date().toISOString();
  db().exec("BEGIN IMMEDIATE;");
  try {
    db().prepare("INSERT INTO staff_members(id,staff_identifier,display_name,email,phone,job_title,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?, ?,?)")
      .run(id,input.staffIdentifier,input.displayName,input.email,input.phone,input.jobTitle,input.status,now,now);
    audit(principal,"staff.created",id,{staffIdentifier:input.staffIdentifier,status:input.status});
    db().exec("COMMIT;");
  } catch(error) { db().exec("ROLLBACK;"); throw error; }
  return getStaff(id)!;
}
export function updateStaff(id: string, input: Record<string,string>, principal: LocalPrincipal): Staff | null {
  const before = getStaff(id); if (!before) return null;
  const now = new Date().toISOString();
  db().exec("BEGIN IMMEDIATE;");
  try {
    db().prepare("UPDATE staff_members SET staff_identifier=?,display_name=?,email=?,phone=?,job_title=?,status=?,updated_at=? WHERE id=?")
      .run(input.staffIdentifier,input.displayName,input.email,input.phone,input.jobTitle,input.status,now,id);
    if(input.status === "inactive") db().prepare("DELETE FROM local_sessions WHERE identity_id IN (SELECT id FROM local_identities WHERE staff_id=?)").run(id);
    audit(principal,"staff.updated",id,{before:{staffIdentifier:before.staffIdentifier,displayName:before.displayName,email:before.email,phone:before.phone,jobTitle:before.jobTitle,status:before.status},after:input});
    db().exec("COMMIT;");
  } catch(error) { db().exec("ROLLBACK;"); throw error; }
  return getStaff(id);
}
export function setStaffArchived(id: string, archived: boolean, principal: LocalPrincipal): Staff | null {
  const before = getStaff(id); if (!before) return null;
  const next = archived ? "archived" : "active";
  db().exec("BEGIN IMMEDIATE;");
  try {
    if (archived) db().prepare("UPDATE staff_members SET status='archived',status_before_archive=?,archived_at=?,updated_at=? WHERE id=?").run(before.status,new Date().toISOString(),new Date().toISOString(),id);
    else db().prepare("UPDATE staff_members SET status=COALESCE(status_before_archive,'active'),status_before_archive=NULL,archived_at=NULL,updated_at=? WHERE id=?").run(new Date().toISOString(),id);
    if(archived)db().prepare("DELETE FROM local_sessions WHERE identity_id IN (SELECT id FROM local_identities WHERE staff_id=?)").run(id);
    audit(principal,archived?"staff.archived":"staff.restored",id,{before:before.status,after:next}); db().exec("COMMIT;");
  } catch(error){db().exec("ROLLBACK;");throw error;}
  return getStaff(id);
}
export function assignBranches(id: string, branchIds: string[], principal: LocalPrincipal): Staff | null {
  if (!getStaff(id)) return null;
  const unique = [...new Set(branchIds)];
  const placeholders = unique.map(()=>"?").join(",");
  if (unique.length && (db().prepare(`SELECT COUNT(*) AS count FROM branches WHERE id IN (${placeholders})`).get(...unique) as {count:number}).count !== unique.length) throw new Error("Choose existing development branches.");
  const now = new Date().toISOString(); db().exec("BEGIN IMMEDIATE;");
  try {
    const active = db().prepare("SELECT branch_id FROM branch_memberships WHERE staff_id=? AND revoked_at IS NULL").all(id) as Array<{branch_id:string}>;
    const current = new Set(active.map((row)=>row.branch_id)); const next = new Set(unique);
    for(const branchId of current) if(!next.has(branchId)) db().prepare("UPDATE branch_memberships SET revoked_at=? WHERE staff_id=? AND branch_id=? AND revoked_at IS NULL").run(now,id,branchId);
    for(const branchId of next) if(!current.has(branchId)) db().prepare("INSERT INTO branch_memberships(staff_id,branch_id,assigned_by,assigned_at) VALUES(?,?,?,?)").run(id,branchId,principal.identityId,now);
    audit(principal,"staff.branches_updated",id,{before:[...current],after:[...next]}); db().exec("COMMIT;");
  } catch(error) { db().exec("ROLLBACK;"); throw error; }
  return getStaff(id);
}
export function listRoles() {
  const roles = db().prepare("SELECT id,name,description,provisional,system_role FROM access_roles ORDER BY system_role DESC,name").all() as Array<{id:string;name:string;description:string;provisional:number;system_role:number}>;
  return roles.map((role)=>({...role,provisional:Boolean(role.provisional),systemRole:Boolean(role.system_role),permissions:(db().prepare("SELECT permission_id FROM role_permissions WHERE role_id=? ORDER BY permission_id").all(role.id) as Array<{permission_id:string}>).map((item)=>item.permission_id)}));
}
export function assignRoles(staffId: string, roleIds: string[], principal: LocalPrincipal): Staff | null {
  const staff = getStaff(staffId); if (!staff) return null;
  if (!principal.roleIds.some((role) => ["system-administrator", "head-office-administrator"].includes(role))) throw new Error("Only an explicitly authorized administrator may change role assignments in this development stage.");
  if (principal.staffId === staffId) throw new Error("You cannot change your own role assignments.");
  const unique = [...new Set(roleIds)];
  if (unique.includes("system-administrator")) throw new Error("The system administrator role is reserved for one-time bootstrap.");
  const placeholders = unique.map(()=>"?").join(",");
  if (unique.length && (db().prepare(`SELECT COUNT(*) AS count FROM access_roles WHERE id IN (${placeholders}) AND system_role=0`).get(...unique) as {count:number}).count !== unique.length) throw new Error("Choose valid non-system roles.");
  const identity = db().prepare("SELECT id FROM local_identities WHERE staff_id=?").get(staffId) as {id:string}|undefined;
  if (!identity && unique.length) throw new Error("Create a local account before assigning a role.");
  const now = new Date().toISOString(); db().exec("BEGIN IMMEDIATE;");
  try {
    if(identity) {
      db().prepare("DELETE FROM identity_role_assignments WHERE identity_id=?").run(identity.id);
      for(const roleId of unique) db().prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_by,assigned_at) VALUES(?,?,?,?)").run(identity.id,roleId,principal.identityId,now);
      db().prepare("INSERT INTO access_audit_events(actor_identity_id,subject_identity_id,staff_id,action,occurred_at,details_json) VALUES(?,?,?,?,?,?)").run(principal.identityId,identity.id,staffId,"access.roles_updated",now,JSON.stringify({roleIds:unique}));
    }
    db().exec("COMMIT;");
  } catch(error) { db().exec("ROLLBACK;"); throw error; }
  return getStaff(staffId);
}
export function listAccessHistory(staffId?: string) {
  const rows = staffId ? db().prepare(`SELECT e.*,a.username AS actor_name,i.username AS subject_name FROM access_audit_events e LEFT JOIN local_identities a ON a.id=e.actor_identity_id LEFT JOIN local_identities i ON i.id=e.subject_identity_id WHERE e.staff_id=? ORDER BY e.id DESC`).all(staffId) : db().prepare(`SELECT e.*,a.username AS actor_name,i.username AS subject_name FROM access_audit_events e LEFT JOIN local_identities a ON a.id=e.actor_identity_id LEFT JOIN local_identities i ON i.id=e.subject_identity_id ORDER BY e.id DESC LIMIT 250`).all();
  return rows as Array<Record<string,unknown>>;
}
export async function provisionAccount(staffId: string, username: string, password: string, principal: LocalPrincipal): Promise<void> {
  const staff = getStaff(staffId); if (!staff) throw new Error("Staff record not found.");
  if ((!/^[a-zA-Z0-9._%+-]{1,48}@[a-zA-Z0-9.-]{1,180}\.[A-Za-z]{2,24}$/.test(username) && !/^[a-zA-Z0-9._-]{3,64}$/.test(username)) || password.length < 14 || password.length > 256) throw new Error("Use a valid username or email and a password of at least 14 characters.");
  return new Promise<void>((resolve,reject)=>{
    const salt=randomBytes(16); const options={N:32768,r:8,p:1,maxmem:64*1024*1024};
    scryptCallback(password,salt,64,options,(err,key)=>{
      if(err){reject(err);return;}
      const now=new Date().toISOString(); const id=randomUUID(); const dbi=db(); dbi.exec("BEGIN IMMEDIATE;");
      try { dbi.prepare("INSERT INTO local_identities(id,staff_id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES(?,?,?,?,?,?, 'active',?,?)").run(id,staffId,username,(key as Buffer).toString("hex"),salt.toString("hex"),JSON.stringify({N:options.N,r:options.r,p:options.p}),now,now); audit(principal,"identity.account_created",staffId,{username}); dbi.exec("COMMIT;"); resolve(); }
      catch(error){dbi.exec("ROLLBACK;");reject(error);}
    });
  });
}
