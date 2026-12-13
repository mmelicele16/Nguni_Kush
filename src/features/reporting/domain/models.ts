export const reportIds = [
  "branches", "staff", "accounts", "content", "media", "reviews", "compliance", "deadlines", "audit", "product-information",
] as const;
export type ReportId = typeof reportIds[number];
export type ReportSort = "occurredAt" | "title" | "status" | "branchName";
export interface ReportFilters {
  readonly report: ReportId;
  readonly query: string;
  readonly from: string;
  readonly to: string;
  readonly branchId: string;
  readonly status: string;
  readonly sort: ReportSort;
  readonly direction: "asc" | "desc";
  readonly page: number;
  readonly pageSize: number;
}
export interface ReportRow {
  readonly id: string;
  readonly branchId: string | null;
  readonly branchName: string;
  readonly title: string;
  readonly status: string;
  readonly occurredAt: string;
  readonly detail: string;
}
export interface ReportResult {
  readonly report: ReportId;
  readonly generatedAt: string;
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
  readonly rows: readonly ReportRow[];
}
export interface DashboardMetric { readonly id: string; readonly label: string; readonly value: number; readonly href: string | null; readonly description: string; }
export interface BranchDashboardData {
  readonly branchId: string;
  readonly branchName: string;
  readonly metrics: readonly DashboardMetric[];
  readonly staff: readonly { id: string; name: string; accountStatus: string }[];
  readonly activity: readonly ReportRow[];
}
export interface HeadOfficeDashboardData {
  readonly generatedAt: string;
  readonly metrics: readonly DashboardMetric[];
  readonly branches: readonly { id: string; name: string; administrativeStatus: string; activeStaff: number; content: number; media: number; pendingReviews: number }[];
  readonly activity: readonly ReportRow[];
  readonly attention: readonly { id: string; label: string; detail: string; href: string; kind: string }[];
  readonly charts: {
    readonly staffByBranch: readonly { label: string; value: number }[];
    readonly contentMediaByBranch: readonly { label: string; content: number; media: number }[];
    readonly reviewStatus: readonly { label: string; value: number }[];
    readonly activityByDay: readonly { label: string; value: number }[];
    readonly deadlines: readonly { label: string; value: number }[];
  };
}
export interface ReportingDataSource {
  headOfficeDashboard(identityId: string): Promise<HeadOfficeDashboardData>;
  branchDashboard(branchId: string, identityId: string): Promise<BranchDashboardData | null>;
  report(filters: ReportFilters): Promise<{ rows: ReportRow[]; total: number }>;
  recordExport(identityId: string, report: ReportId, filters: ReportFilters, count: number): Promise<void>;
}

export const reportLabels: Record<ReportId, string> = {
  branches: "Organisation and branch administration", staff: "Staff and branch assignments", accounts: "Account status", "product-information": "Internal product information",
  content: "Internal content activity", media: "Media library and provenance", reviews: "Internal review activity",
  compliance: "Compliance record status", deadlines: "Review and expiry dates", audit: "Administrative audit activity",
};
