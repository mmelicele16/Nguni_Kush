import { describe, expect, it } from "vitest";
import { parseReportFilters } from "./filters";

describe("parseReportFilters", () => {
  it("accepts a date range and paging values", () => {
    const result = parseReportFilters(new URLSearchParams("report=deadlines&from=2026-01-01&to=2026-12-31&page=2&pageSize=50"));
    expect("value" in result && result.value).toMatchObject({ report: "deadlines", from: "2026-01-01", page: 2, pageSize: 50 });
  });
  it.each(["from=2026-02-30", "from=2026-02-02&to=2026-02-01", "page=0", "pageSize=101", "report=orders", "sort=__proto__", "q=a&q=b"]) ("rejects malformed filters: %s", (query) => {
    expect(parseReportFilters(new URLSearchParams(query))).toHaveProperty("error");
  });
});
