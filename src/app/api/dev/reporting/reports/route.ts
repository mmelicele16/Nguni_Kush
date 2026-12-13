import { NextResponse, connection } from "next/server";
import { getRequestPrincipal, isLocalAuthAvailable } from "@/features/identity/server/local-auth";
import { parseReportFilters } from "@/features/reporting/domain/filters";
import { getReportingService, isLocalReportingAvailable, ReportingAccessError } from "@/server/reporting";

function fail(message: string, status: number) { return NextResponse.json({ message }, { status, headers: { "Cache-Control": "no-store" } }); }
function csvCell(value: string): string {
  const safe = /^[\s\uFEFF]*[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
export async function GET(request: Request) {await connection();
  if (!isLocalReportingAvailable() || !isLocalAuthAvailable()) return fail("Local reporting is unavailable.", 404);
  const principal = await getRequestPrincipal(request);
  if (!principal) return fail("Sign in is required.", 401);
  const url = new URL(request.url);
  const parsed = parseReportFilters(url.searchParams);
  if ("error" in parsed) return fail(parsed.error, 400);
  try {
    const service = getReportingService();
    if (url.searchParams.get("format") === "csv") {
      const rows = await service.export(principal, parsed.value);
      const generatedAt = new Date().toISOString();
      const header = ["ID", "Branch", "Title", "Status", "Date", "Detail"];
      const lines = [header, ...rows.map(row => [row.id, row.branchName, row.title, row.status, row.occurredAt, row.detail])];
      const body = `\uFEFF${lines.map(line => line.map(csvCell).join(",")).join("\r\n")}`;
      return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="nguni-kush-${parsed.value.report}.csv"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Report-Generated-At": generatedAt } });
    }
    return NextResponse.json({ ...await service.report(principal, parsed.value), report: parsed.value.report, generatedAt: new Date().toISOString(), page: parsed.value.page, pageSize: parsed.value.pageSize }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ReportingAccessError) return fail(error.message, error.status);
    return fail("The report could not be generated.", 500);
  }
}
