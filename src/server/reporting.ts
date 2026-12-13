import { isLocalRuntimeEnabled } from "@/server/runtime-mode";
import { SqliteReportingDataSource } from "@/data/sqlite/sqlite-reporting-data-source";
import type { ReportingDataSource } from "@/features/reporting/domain/models";
import type { LocalPrincipal } from "@/features/identity/domain/permissions";
import { can, hasHeadOfficeScope } from "@/features/identity/domain/permissions";
import type { ReportFilters } from "@/features/reporting/domain/models";

export class ReportingAccessError extends Error { constructor(readonly status: 400 | 403 | 404, message: string) { super(message); } }
export class LocalReportingService {
  constructor(private readonly source: ReportingDataSource) {}
  async headOffice(principal: LocalPrincipal) {
    if (!can(principal, "reporting.read") || !hasHeadOfficeScope(principal)) throw new ReportingAccessError(404, "Reporting is unavailable.");
    const data=await this.source.headOfficeDashboard(principal.identityId);
    return can(principal,"product-information.read")?data:{...data,metrics:data.metrics.filter(m=>!m.id.startsWith("product-info-"))};
  }
  async branch(principal: LocalPrincipal, branchId: string) {
    if (!can(principal, "branch.read")) throw new ReportingAccessError(404, "Branch workspace is unavailable.");
    if (!hasHeadOfficeScope(principal) && !principal.branchIds.includes(branchId)) throw new ReportingAccessError(404, "Branch workspace is unavailable.");
    const data = await this.source.branchDashboard(branchId, principal.identityId);
    if (!data) return null;
    const allowed = new Set([
      "profile",
      ...(can(principal, "staff.read") ? ["staff", "active-staff"] : []),
      ...(can(principal, "content.read") ? ["content"] : []),
      ...(can(principal, "product-information.read") ? ["product-info"] : []),
      ...(can(principal, "media.read") ? ["media"] : []),
      ...(can(principal, "compliance.read") ? ["pending", "changes", "upcoming"] : []),
      ...(can(principal, "notification.read") && can(principal, "compliance.read") ? ["unread"] : []),
    ]);
    return { ...data, metrics: data.metrics.filter(item => allowed.has(item.id)), staff: can(principal, "staff.read") ? data.staff : [], activity: can(principal, "activity.read") ? data.activity : [] };
  }
  async report(principal: LocalPrincipal, filters: ReportFilters) {
    if (!can(principal, "reporting.read") || !hasHeadOfficeScope(principal)) throw new ReportingAccessError(403, "Head-office reporting permission is required.");
    if (filters.report === "product-information" && !can(principal, "product-information.read")) throw new ReportingAccessError(403, "Product information reporting permission is required.");
    if (filters.branchId && !await this.source.branchDashboard(filters.branchId, principal.identityId)) throw new ReportingAccessError(400, "Choose a configured branch.");
    return await this.source.report(filters);
  }
  async export(principal: LocalPrincipal, filters: ReportFilters) {
    const first = await this.report(principal, { ...filters, page: 1, pageSize: 100 });
    if (first.total > 10000) throw new ReportingAccessError(400, "Narrow the filters before exporting more than 10,000 rows.");
    const rows = [...first.rows];
    for (let page = 2; rows.length < first.total; page++) rows.push(...(await this.report(principal, { ...filters, page, pageSize: 100 })).rows);
    await this.source.recordExport(principal.identityId, filters.report, filters, rows.length);
    return rows;
  }
}
let service: LocalReportingService | undefined;
export function getReportingService() { service ??= new LocalReportingService(new SqliteReportingDataSource()); return service; }
export function isLocalReportingAvailable() { return isLocalRuntimeEnabled(); }
