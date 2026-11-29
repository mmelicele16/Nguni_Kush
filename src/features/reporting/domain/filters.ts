import { reportIds, type ReportFilters, type ReportSort } from "./models";

export type FilterResult = { readonly value: ReportFilters } | { readonly error: string };
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const statuses: Partial<Record<ReportFilters["report"], readonly string[]>> = {
  branches:["active","inactive"], staff:["active","inactive"], accounts:["active","disabled"],
  content:["created","updated","archived","restored"], media:["draft","pending_review","changes_requested","approved_internal","rejected"],
  reviews:["submit","assign","under_review","changes_requested","internally_accepted","rejected","withdraw","archive","restore"], "product-information":["draft","submitted","changes_requested","internally_accepted","rejected","archived"],
  compliance:["draft","submitted","under_review","changes_requested","internally_accepted","rejected","withdrawn","archived"], deadlines:["review","expiry"], audit:["recorded"],
};
function validDate(value: string): boolean {
  if (!datePattern.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function parseReportFilters(params: URLSearchParams): FilterResult {
  const allowed = new Set(["report", "q", "from", "to", "branchId", "status", "sort", "direction", "page", "pageSize", "format"]);
  for (const key of params.keys()) if (!allowed.has(key) || params.getAll(key).length !== 1) return { error: "Unsupported or repeated report filter." };
  const report = params.get("report") ?? "branches";
  if (!reportIds.includes(report as typeof reportIds[number])) return { error: "Choose a supported report." };
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  if ((from && !validDate(from)) || (to && !validDate(to))) return { error: "Dates must be valid calendar dates in YYYY-MM-DD format." };
  if (from && to && from > to) return { error: "The start date must be on or before the end date." };
  const query = params.get("q") ?? "";
  const branchId = params.get("branchId") ?? "";
  const status = params.get("status") ?? "";
  const sort = params.get("sort") ?? "occurredAt";
  const direction = params.get("direction") ?? "desc";
  const page = Number(params.get("page") ?? "1");
  const pageSize = Number(params.get("pageSize") ?? "25");
  const format = params.get("format") ?? "json";
  if (query.length > 120 || branchId.length > 100 || status.length > 60) return { error: "A report filter exceeds its allowed length." };
  if (status && !(statuses[report as ReportFilters["report"]] ?? []).includes(status)) return { error: "The selected status is not valid for this report." };
  if (!( ["occurredAt", "title", "status", "branchName"] as ReportSort[]).includes(sort as ReportSort)) return { error: "Unsupported report sort." };
  if (direction !== "asc" && direction !== "desc") return { error: "Unsupported sort direction." };
  if (!Number.isInteger(page) || page < 1 || page > 100000 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) return { error: "Invalid report pagination." };
  if (format !== "json" && format !== "csv") return { error: "Unsupported report format." };
  return { value: { report: report as ReportFilters["report"], query, from, to, branchId, status, sort: sort as ReportSort, direction, page, pageSize } };
}
