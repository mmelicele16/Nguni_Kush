import type { Database, SqlValue } from "@/data/sqlite/database.mjs";
import type { ReportFilters, ReportId, ReportRow, HeadOfficeDashboardData, BranchDashboardData, ReportingDataSource } from "@/features/reporting/domain/models";
import { getDevelopmentDatabase } from "./sqlite-core.mjs";

type Row = Record<string, unknown>;
type BranchRow = { id: string; display_name: string; administrative_status: string };
const activeStates = "state NOT IN ('archived','withdrawn','rejected')";

export class SqliteReportingDataSource implements ReportingDataSource {
  constructor(private readonly db: Database = getDevelopmentDatabase()) {}
  private async scalar(sql:string):Promise<number>{return Number((await this.db.prepare(sql).get() as {n:number}).n);}

  async headOfficeDashboard(identityId: string): Promise<HeadOfficeDashboardData> {
    const branches = await this.db.prepare("SELECT id,display_name,administrative_status FROM branches ORDER BY id").all() as BranchRow[];
    const activeStaff = async (branchId?: string) => {
      const row = branchId
        ? await this.db.prepare("SELECT COUNT(DISTINCT s.id) n FROM staff_members s JOIN local_identities i ON i.staff_id=s.id AND i.status='active' JOIN branch_memberships bm ON bm.staff_id=s.id AND bm.revoked_at IS NULL WHERE s.status='active' AND s.archived_at IS NULL AND bm.branch_id=?").get(branchId)
        : await this.db.prepare("SELECT COUNT(*) n FROM local_identities i JOIN staff_members s ON s.id=i.staff_id WHERE i.status='active' AND s.status='active' AND s.archived_at IS NULL").get();
      return Number((row as { n: number }).n);
    };
    const assignments = Number((await this.db.prepare("SELECT COUNT(*) n FROM branch_memberships bm JOIN staff_members s ON s.id=bm.staff_id AND s.status='active' AND s.archived_at IS NULL WHERE bm.revoked_at IS NULL").get() as { n: number }).n);
    const count = async (table: "internal_content_records" | "media_assets", branchId?: string) => {
      const where = table === "internal_content_records" ? "status='draft'" : "review_status<>'archived'";
      const scope = branchId ? " AND branch_id=?" : "";
      return Number((await this.db.prepare(`SELECT COUNT(*) n FROM ${table} WHERE ${where}${scope}`).get(...(branchId ? [branchId] : [])) as { n: number }).n);
    };
    const complianceCount = async (stateClause: string, branchId?: string) => Number((await this.db.prepare(`SELECT COUNT(*) n FROM compliance_records WHERE ${activeStates} AND ${stateClause}${branchId ? " AND branch_id=?" : ""}`).get(...(branchId ? [branchId] : [])) as { n: number }).n);
    const today = new Date().toISOString().slice(0, 10), horizon = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const dueCount = async (column: "review_date" | "expiry_date", branchId?: string) => Number((await this.db.prepare(`SELECT COUNT(*) n FROM compliance_records WHERE ${activeStates} AND ${column}<>'' AND ${column}>=? AND ${column}<=?${branchId ? " AND branch_id=?" : ""}`).get(today,horizon,...(branchId ? [branchId] : [])) as { n: number }).n);
    const unread = Number((await this.db.prepare("SELECT COUNT(*) n FROM compliance_notifications WHERE recipient_identity_id=? AND read_at IS NULL").get(identityId) as { n: number }).n);
    const pending = await complianceCount("state IN ('submitted','under_review')"), changes = await complianceCount("state='changes_requested'");
    const metrics = [
      metric("branches", "Configured branches", branches.length, "/head-office/branches", "Local branch records"),
      metric("active-branches", "Administratively active", branches.filter(b => b.administrative_status === "active").length, "/head-office/branches", "Administrative setting only"),
      metric("active-staff", "Active staff accounts", await activeStaff(), "/head-office/staff", "Active identities linked to active staff"),
      metric("assignments", "Branch assignments", assignments, "/head-office/staff", "Current, non-revoked assignments"),
      metric("content", "Internal content records", await count("internal_content_records"), "/head-office/content", "Non-archived local drafts"),
      metric("media", "Media assets", await count("media_assets"), "/head-office/media", "Non-archived internal assets"),
      metric("pending", "Pending internal reviews", pending, "/head-office/approvals?state=submitted", "Submitted or under review"),
      metric("changes", "Outstanding change requests", changes, "/head-office/approvals?state=changes_requested", "Internal review requests"),
      metric("review-due", "Upcoming reviews", await dueCount("review_date"), "/head-office/reports?report=deadlines&status=review", "Through the next 30 calendar days"),
      metric("expiring", "Expiring records", await dueCount("expiry_date"), "/head-office/reports?report=deadlines&status=expiry", "Through the next 30 calendar days"),
      metric("notifications", "Unread notifications", unread, "/head-office/compliance", "For your current local identity"),
      metric("product-info-total","Internal product information records",await this.scalar("SELECT COUNT(*) n FROM product_information_records WHERE status<>'archived'"),"/head-office/products","Unpublished internal records only"),
      metric("product-info-drafts","Product information drafts",await this.scalar("SELECT COUNT(*) n FROM product_information_records WHERE status='draft'"),"/head-office/products","Internal drafts"),
      metric("product-info-review","Awaiting information review",await this.scalar("SELECT COUNT(*) n FROM product_information_records WHERE status='submitted'"),"/head-office/products","Internal review queue"),
      metric("product-info-amendments","Information requiring amendments",await this.scalar("SELECT COUNT(*) n FROM product_information_records WHERE status='changes_requested'"),"/head-office/products","Changes requested internally"),
      metric("product-info-accepted","Internally accepted information",await this.scalar("SELECT COUNT(*) n FROM product_information_records WHERE status='internally_accepted'"),"/head-office/products","Not public or commercially approved"),
      metric("product-info-archived","Archived information records",await this.scalar("SELECT COUNT(*) n FROM product_information_records WHERE status='archived'"),"/head-office/products","Archived internal records"),
      metric("product-info-missing","Records with information gaps",await this.scalar("SELECT COUNT(*) n FROM product_information_records p WHERE p.status<>'archived' AND (trim(p.description)='' OR p.category_id IS NULL OR EXISTS(SELECT 1 FROM product_information_attribute_definitions d WHERE d.required=1 AND d.archived_at IS NULL AND NOT EXISTS(SELECT 1 FROM product_information_attribute_values v WHERE v.record_id=p.id AND v.attribute_id=d.id)) )"),"/head-office/products","Missing a description, category, or required attribute"),
      metric("product-info-media","Records with associated media",await this.scalar("SELECT COUNT(DISTINCT record_id) n FROM product_information_media"),"/head-office/products","Internal media associations"),
    ];
    const attention = await this.attention(identityId);
    const branchMetrics = await Promise.all(branches.map(async b => ({ id: b.id, name: b.display_name, administrativeStatus: b.administrative_status, activeStaff: await activeStaff(b.id), content: await count("internal_content_records", b.id), media: await count("media_assets", b.id), pendingReviews: await complianceCount("state IN ('submitted','under_review')", b.id) })));
    const staffByBranch = branchMetrics.map(b => ({ label: b.name, value: b.activeStaff }));
    const contentMediaByBranch = branchMetrics.map(b => ({ label: b.name, content: b.content, media: b.media }));
    const reviewStatus = await Promise.all(["submitted", "under_review", "changes_requested", "internally_accepted", "rejected"].map(async state => ({ label: state.replaceAll("_", " "), value: Number((await this.db.prepare("SELECT COUNT(*) n FROM compliance_records WHERE state=?").get(state) as { n: number }).n) })));
    const allActivity = await this.activityRows();
    const activityByDay = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(Date.now() - (6 - index) * 86400000).toISOString().slice(0, 10);
      const value = allActivity.filter(row => row.occurredAt.slice(0, 10) === date).length;
      return { label: date.slice(5), value };
    });
    const deadlines = [{ label: "Review dates", value: await dueCount("review_date") }, { label: "Expiry dates", value: await dueCount("expiry_date") }];
    return { generatedAt: new Date().toISOString(), metrics, branches: branchMetrics, activity: allActivity.slice(0, 8), attention, charts: { staffByBranch, contentMediaByBranch, reviewStatus, activityByDay, deadlines } };
  }

  async branchDashboard(branchId: string, identityId: string): Promise<BranchDashboardData | null> {
    const branch = await this.db.prepare("SELECT id,display_name FROM branches WHERE id=?").get(branchId) as { id: string; display_name: string } | undefined;
    if (!branch) return null;
    const scalar = async (sql: string, ...args: SqlValue[]) => Number((await this.db.prepare(sql).get(...args) as { n: number }).n);
    const today = new Date().toISOString().slice(0,10), horizon = new Date(Date.now() + 30 * 86400000).toISOString().slice(0,10);
    const metrics = [
      metric("profile", "Branch profile", 1, `/branch/settings?branchId=${branchId}`, "Current local placeholder"),
      metric("product-info", "Associated product information", await scalar("SELECT COUNT(*) n FROM product_information_branch_associations a JOIN product_information_records p ON p.id=a.record_id WHERE a.branch_id=? AND p.status<>'archived'",branchId), `/branch/product-information?branchId=${branchId}`, "Administrative reference only; not stock or availability"),
      metric("staff", "Assigned staff", await scalar("SELECT COUNT(DISTINCT s.id) n FROM staff_members s JOIN branch_memberships bm ON bm.staff_id=s.id WHERE bm.branch_id=? AND bm.revoked_at IS NULL AND s.status='active' AND s.archived_at IS NULL", branchId), `/branch/staff?branchId=${branchId}`, "Current branch assignments"),
      metric("active-staff", "Active staff accounts", await scalar("SELECT COUNT(DISTINCT s.id) n FROM staff_members s JOIN local_identities i ON i.staff_id=s.id AND i.status='active' JOIN branch_memberships bm ON bm.staff_id=s.id WHERE bm.branch_id=? AND bm.revoked_at IS NULL AND s.status='active' AND s.archived_at IS NULL", branchId), `/branch/staff?branchId=${branchId}`, "Linked active identities"),
      metric("content", "Internal content", await scalar("SELECT COUNT(*) n FROM internal_content_records WHERE branch_id=? AND status='draft'", branchId), `/branch/records?branchId=${branchId}`, "Non-archived local drafts"),
      metric("media", "Media assets", await scalar("SELECT COUNT(*) n FROM media_assets WHERE branch_id=? AND review_status<>'archived'", branchId), `/branch/media?branchId=${branchId}`, "Non-archived branch assets"),
      metric("pending", "Pending reviews", await scalar("SELECT COUNT(*) n FROM compliance_records WHERE branch_id=? AND state IN ('submitted','under_review')", branchId), `/branch/compliance?branchId=${branchId}`, "Submitted or under review"),
      metric("changes", "Change requests", await scalar("SELECT COUNT(*) n FROM compliance_records WHERE branch_id=? AND state='changes_requested'", branchId), `/branch/compliance?branchId=${branchId}`, "Awaiting updates"),
      metric("upcoming", "Upcoming review dates", await scalar(`SELECT COUNT(*) n FROM compliance_records WHERE branch_id=? AND ${activeStates} AND review_date<>'' AND review_date>=? AND review_date<=?`, branchId, today, horizon), `/branch/compliance?branchId=${branchId}`, "Through the next 30 calendar days"),
      metric("unread", "Unread notifications", await scalar("SELECT COUNT(*) n FROM compliance_notifications n JOIN compliance_records r ON r.id=n.record_id WHERE n.recipient_identity_id=? AND n.read_at IS NULL AND r.branch_id=?", identityId, branchId), `/branch/compliance?branchId=${branchId}`, "For your current identity"),
    ];
    const staff = await this.db.prepare("SELECT s.id,s.display_name,i.status account_status FROM staff_members s JOIN branch_memberships bm ON bm.staff_id=s.id AND bm.revoked_at IS NULL LEFT JOIN local_identities i ON i.staff_id=s.id WHERE bm.branch_id=? AND s.status='active' AND s.archived_at IS NULL ORDER BY s.display_name").all(branchId) as Array<{ id: string; display_name: string; account_status: string | null }>;
    return { branchId, branchName: branch.display_name, metrics, staff: staff.map(s => ({ id: s.id, name: s.display_name, accountStatus: s.account_status ?? "no local account" })), activity: (await this.activityRows(branchId)).slice(0, 8) };
  }

  async report(filters: ReportFilters): Promise<{ rows: ReportRow[]; total: number }> {
    let rows = await this.rowsFor(filters.report);
    if (filters.branchId) rows = rows.filter(row => row.branchId === filters.branchId);
    if (filters.status) rows = rows.filter(row => row.status.toLowerCase() === filters.status.toLowerCase());
    if (filters.from) rows = rows.filter(row => row.occurredAt.slice(0, 10) >= filters.from);
    if (filters.to) rows = rows.filter(row => row.occurredAt.slice(0, 10) <= filters.to);
    if (filters.query) {
      const q = filters.query.toLocaleLowerCase();
      rows = rows.filter(row => `${row.title} ${row.branchName} ${row.status} ${row.detail}`.toLocaleLowerCase().includes(q));
    }
    const sign = filters.direction === "asc" ? 1 : -1;
    rows.sort((a, b) => String(a[filters.sort]).localeCompare(String(b[filters.sort]), undefined, { sensitivity: "base" }) * sign || a.id.localeCompare(b.id));
    const total = rows.length;
    return { total, rows: rows.slice((filters.page - 1) * filters.pageSize, filters.page * filters.pageSize) };
  }

  async recordExport(identityId: string, report: ReportId, filters: ReportFilters, count: number): Promise<void> {
    await this.db.prepare("INSERT INTO access_audit_events(actor_identity_id,action,occurred_at,details_json) VALUES(?,?,?,?)").run(identityId, "report.csv_export", new Date().toISOString(), JSON.stringify({ report, count, branchId: filters.branchId || null, from: filters.from || null, to: filters.to || null, status: filters.status || null }));
  }

  private async rowsFor(report: ReportId): Promise<ReportRow[]> {
    const q = async (sql: string) => await this.db.prepare(sql).all() as Row[];
    const branchName = async (id: unknown) => id == null ? "Organisation" : String((await this.db.prepare("SELECT display_name FROM branches WHERE id=?").get(id as SqlValue) as { display_name?: string } | undefined)?.display_name ?? "Unknown branch");
    const map = async (r: Row, titleKey: string, statusKey: string, dateKey: string, detail: string, idKey = "id", branchKey = "branch_id"): Promise<ReportRow> => ({ id: String(r[idKey]), branchId: r[branchKey] == null ? null : String(r[branchKey]), branchName: await branchName(r[branchKey]), title: String(r[titleKey] ?? ""), status: String(r[statusKey] ?? ""), occurredAt: String(r[dateKey] ?? ""), detail });
    switch (report) {
      case "branches": return [ ...await Promise.all((await q("SELECT id,id branch_id,display_name,administrative_status,updated_at FROM branches")).map(async r => await map(r,"display_name","administrative_status","updated_at","Branch administration"))), ...(await q("SELECT id,display_name,updated_at FROM organizations")).map(r=>({id:String(r.id),branchId:null,branchName:"Organisation",title:String(r.display_name),status:"configured",occurredAt:String(r.updated_at),detail:"Organisation administration"})) ];
      case "staff": return await Promise.all((await q("SELECT s.id,s.display_name,s.status,bm.branch_id,COALESCE(bm.assigned_at,s.created_at) occurred_at FROM staff_members s LEFT JOIN branch_memberships bm ON bm.staff_id=s.id AND bm.revoked_at IS NULL WHERE s.archived_at IS NULL")).map(async r => ({ ...await map(r,"display_name","status","occurred_at", r.branch_id ? "Current branch assignment" : "No current branch assignment", "id"),id:`${String(r.id)}:${String(r.branch_id??"unassigned")}` })));
      case "accounts": return await Promise.all((await q("SELECT i.id,i.username,i.status,i.updated_at,s.display_name,bm.branch_id FROM local_identities i LEFT JOIN staff_members s ON s.id=i.staff_id LEFT JOIN branch_memberships bm ON bm.staff_id=s.id AND bm.revoked_at IS NULL")).map(async r => ({ id:`${String(r.id)}:${String(r.branch_id??"unassigned")}`,branchId:r.branch_id == null ? null : String(r.branch_id),branchName:await branchName(r.branch_id),title:String(r.display_name ?? r.username),status:String(r.status),occurredAt:String(r.updated_at),detail:`Local account · ${String(r.username)}` })));
      case "product-information": return await Promise.all((await q("SELECT p.id,p.internal_identifier,p.display_name,p.status,p.updated_at,p.description,p.category_id,a.branch_id,c.name category_name,(SELECT COUNT(*) FROM product_information_media pm WHERE pm.record_id=p.id) media_count FROM product_information_records p LEFT JOIN product_information_branch_associations a ON a.record_id=p.id LEFT JOIN product_information_categories c ON c.id=p.category_id")).map(async r=>({id:`${String(r.id)}:${String(r.branch_id??"organization")}`,branchId:r.branch_id==null?null:String(r.branch_id),branchName:await branchName(r.branch_id),title:String(r.display_name),status:String(r.status),occurredAt:String(r.updated_at),detail:`Internal identifier ${String(r.internal_identifier)} · ${r.category_name?String(r.category_name):"No category"} · ${Number(r.media_count)} media reference(s)${String(r.description??"").trim()?"":" · missing description"}`})));
      case "content": return await Promise.all((await q("SELECT rev.id,rev.action,rev.occurred_at,rev.actor,r.title,r.branch_id FROM internal_content_revisions rev JOIN internal_content_records r ON r.id=rev.record_id")).map(async r => await map(r,"title","action","occurred_at",`Content activity · ${String(r.actor)}`)));
      case "media": return await Promise.all((await q("SELECT m.id,m.title,m.review_status,m.updated_at,m.branch_id,m.provenance,m.source_information FROM media_assets m WHERE m.review_status<>'archived'")).map(async r => await map(r,"title","review_status","updated_at",`Provenance: ${String(r.provenance)} · ${String(r.source_information)}`)));
      case "reviews": return await Promise.all((await q("SELECT e.id,e.action,e.occurred_at,e.record_id,e.branch_id,r.title,e.reason FROM compliance_review_events e JOIN compliance_records r ON r.id=e.record_id")).map(async r => await map(r,"title","action","occurred_at",String(r.reason),"id")));
      case "compliance": return await Promise.all((await q("SELECT id,title,state,updated_at,branch_id,reference_identifier FROM compliance_records")).map(async r => await map(r,"title","state","updated_at",`Reference: ${String(r.reference_identifier || "—")}`)));
      case "deadlines": return (await Promise.all((await q("SELECT id,title,state,review_date,expiry_date,branch_id FROM compliance_records WHERE review_date<>'' OR expiry_date<>''")).map(async r => await Promise.all(([{ field:"review_date", label:"review" },{ field:"expiry_date", label:"expiry" }] as const).filter(x => String(r[x.field] ?? "")).map(async x => await map({ ...r, id:`${String(r.id)}:${x.label}`, date:r[x.field], type:x.label },"title","type","date",`${x.label} date · ${String(r.state)}`)))))).flat();
      case "audit": return await this.activityRows();
    }
  }

  private async activityRows(branchId?: string, limit?: number): Promise<ReportRow[]> {
    const union = `SELECT 'management:'||id id,scope,target_id branch_id,action,status,occurred_at,title,detail FROM (
      SELECT id,scope,CASE WHEN scope='branch' THEN target_id ELSE NULL END target_id,action,'recorded' status,occurred_at,action title,'Organisation/branch settings change' detail FROM audit_events
      UNION ALL SELECT 'access:'||id,CASE WHEN branch_id IS NULL THEN 'organization' ELSE 'branch' END,branch_id,action,'recorded',occurred_at,action,'Access administration' FROM access_audit_events
      UNION ALL SELECT 'content:'||rev.id,'branch',r.branch_id,rev.action,'recorded',rev.occurred_at,r.title,'Internal content revision' FROM internal_content_revisions rev JOIN internal_content_records r ON r.id=rev.record_id
      UNION ALL SELECT 'media:'||rev.id,'branch',m.branch_id,rev.action,'recorded',rev.occurred_at,m.title,'Internal media revision' FROM media_revisions rev JOIN media_assets m ON m.id=rev.media_id
      UNION ALL SELECT 'compliance:'||e.id,CASE WHEN e.branch_id IS NULL THEN 'organization' ELSE 'branch' END,e.branch_id,e.action,'recorded',e.occurred_at,r.title,'Governance audit event' FROM compliance_audit_events e JOIN compliance_records r ON r.id=e.record_id
      UNION ALL SELECT 'review:'||e.id,'branch',r.branch_id,'review.'||e.action,'recorded',e.occurred_at,r.title,e.reason FROM compliance_review_events e JOIN compliance_records r ON r.id=e.record_id
      UNION ALL SELECT 'product-information:'||rev.id||':'||COALESCE(a.branch_id,'organization'),'branch',a.branch_id,rev.action,'recorded',rev.occurred_at,p.display_name,'Internal product information revision' FROM product_information_revisions rev JOIN product_information_records p ON p.id=rev.record_id LEFT JOIN product_information_branch_associations a ON a.record_id=p.id
    )`;
    const rows = await this.db.prepare(`SELECT * FROM (${union}) ORDER BY occurred_at DESC`).all() as Row[];
    const mapped = await Promise.all(rows.filter(r => !branchId || r.branch_id === branchId).map(async r => ({ id:String(r.id),branchId:r.branch_id == null ? null : String(r.branch_id),branchName:r.branch_id == null ? "Organisation" : String((await this.db.prepare("SELECT display_name FROM branches WHERE id=?").get(r.branch_id as SqlValue) as { display_name?: string } | undefined)?.display_name ?? "Unknown branch"),title:String(r.title),status:String(r.status),occurredAt:String(r.occurred_at),detail:String(r.detail) })));
    return limit ? mapped.slice(0, limit) : mapped;
  }

  private async attention(identityId: string): Promise<HeadOfficeDashboardData["attention"]> {
    const items: HeadOfficeDashboardData["attention"][number][] = [];
    const pending = await this.db.prepare("SELECT id,title,state,branch_id,assigned_reviewer_identity_id FROM compliance_records WHERE state IN ('submitted','under_review','changes_requested') ORDER BY updated_at DESC LIMIT 100").all() as Row[];
    for (const row of pending) if(String(row.state)==="changes_requested"||String(row.state)==="under_review"||row.assigned_reviewer_identity_id==null) items.push({ id:`review:${String(row.id)}`,label:String(row.state)==="changes_requested"?"Change request outstanding":String(row.state)==="under_review"?"Review in progress":"Review assignment needed",detail:`${String(row.title)} · ${await branchNameFor(this.db,row.branch_id)}`,href:`/head-office/approvals?recordId=${encodeURIComponent(String(row.id))}`,kind:String(row.state) });
    const due = await this.db.prepare(`SELECT id,title,state,branch_id,review_date,expiry_date FROM compliance_records WHERE ${activeStates} AND ((review_date<>'' AND review_date<=?) OR (expiry_date<>'' AND expiry_date<=?)) ORDER BY COALESCE(NULLIF(review_date,''),expiry_date) LIMIT 100`).all(new Date(Date.now()+30*86400000).toISOString().slice(0,10),new Date(Date.now()+30*86400000).toISOString().slice(0,10)) as Row[];
    for (const row of due) { for (const field of ["review_date","expiry_date"] as const) { const date=String(row[field]??"");if(date&&date<=new Date(Date.now()+30*86400000).toISOString().slice(0,10))items.push({id:`${field}:${String(row.id)}`,label:date<new Date().toISOString().slice(0,10)?`Overdue ${field.replace("_date","")}`:`Upcoming ${field.replace("_date","")}`,detail:`${String(row.title)} · ${date} · ${await branchNameFor(this.db,row.branch_id)}`,href:`/head-office/compliance?recordId=${encodeURIComponent(String(row.id))}`,kind:field});} }
    const branches=await this.db.prepare("SELECT id,display_name FROM branches WHERE trim(address)='' OR trim(contact_email)='' ORDER BY id").all() as Array<{id:string;display_name:string}>;
    for(const b of branches)items.push({id:`profile:${b.id}`,label:"Branch profile setup incomplete",detail:`${b.display_name} · address or contact email is empty`,href:`/head-office/branches/${encodeURIComponent(b.id)}`,kind:"profile"});
    const media=await this.db.prepare("SELECT id,title,branch_id FROM media_assets WHERE review_status='pending_review' ORDER BY updated_at LIMIT 100").all() as Row[];
    for(const m of media)items.push({id:`media:${String(m.id)}`,label:"Internal media needs review",detail:`${String(m.title)} · ${await branchNameFor(this.db,m.branch_id)}`,href:`/head-office/media?mediaId=${encodeURIComponent(String(m.id))}`,kind:"media"});
    const notices=await this.db.prepare("SELECT n.id,n.title,n.message,n.record_id,r.branch_id FROM compliance_notifications n JOIN compliance_records r ON r.id=n.record_id WHERE n.recipient_identity_id=? AND n.read_at IS NULL ORDER BY n.created_at DESC LIMIT 100").all(identityId) as Row[];
    for(const n of notices) if(!items.some(item=>item.id.endsWith(`:${String(n.record_id)}`))) items.push({id:`notification:${String(n.id)}`,label:String(n.title),detail:String(n.message),href:`/head-office/compliance?recordId=${encodeURIComponent(String(n.record_id))}`,kind:"notification"});
    return items.slice(0, 120);
  }
}

function metric(id:string,label:string,value:number,href:string,description:string) { return {id,label,value,href,description}; }
async function branchNameFor(db:Database,id:unknown):Promise<string> { return id==null?"Organisation":String((await db.prepare("SELECT display_name FROM branches WHERE id=?").get(id as SqlValue) as {display_name?:string}|undefined)?.display_name??"Unknown branch"); }
