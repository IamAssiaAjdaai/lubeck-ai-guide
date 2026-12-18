import { describe, expect, it } from "vitest";

import { lastMonth, readReportMonth, reportCsv, reportCsvResponse, type PartnerReport } from "@/lib/partners/report";

const now = new Date("2027-01-31T23:00:00Z");
const row = { placeId: 1, locale: "de", language: "Deutsch", scans: 3, plays: 2, completed: 1 };
const report = (name: string): PartnerReport => ({ month: "2026-12", months: [], running: false, rows: [{ ...row, name }], total: row });

describe("partner report (#495)", () => {
  it("opens the last complete month unless a real past month is asked for", () => {
    expect(lastMonth(now)).toBe("2026-12");
    expect(readReportMonth("2026-11", now)).toBe("2026-11");
    for (const value of [undefined, ["2026-11"], "2026-13", "2027-02", "x"]) expect(readReportMonth(value, now)).toBe("2026-12");
  });

  it("writes CSV that spreadsheets read safely", () => {
    expect(reportCsv(report('Hall "A", left'))).toBe(
      '\uFEFFMonth,Place,Language,QR scans,Audio plays,Completed plays\r\n2026-12,"Hall ""A"", left",Deutsch,3,2,1\r\n',
    );
    expect(reportCsv(report("=HYPERLINK(1)"))).toContain(",'=HYPERLINK(1),");
    expect(reportCsvResponse(report("x"), 'mu"seum').headers.get("content-disposition")).toBe('attachment; filename="citywalk-museum-2026-12.csv"');
  });
});
