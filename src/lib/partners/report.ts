export type ListenTotals = Readonly<{ scans: number; plays: number; completed: number }>;
export type PartnerReportRow = ListenTotals & Readonly<{ placeId: number; name: string; locale: string; language: string }>;
export type PartnerReport = Readonly<{
  /** `YYYY-MM`, UTC. */
  month: string;
  /** Months to choose from, newest first. */
  months: readonly string[];
  /** The month is not over yet. */
  running: boolean;
  rows: readonly PartnerReportRow[];
  total: ListenTotals;
}>;

const monthOf = (date: Date) => date.toISOString().slice(0, 7);

export function currentMonth(now = new Date()): string {
  return monthOf(now);
}

export function lastMonth(now = new Date()): string {
  return monthOf(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)));
}

/** The requested month, or the last complete one. */
export function readReportMonth(value: unknown, now = new Date()): string {
  return typeof value === "string" && /^20\d{2}-(?:0[1-9]|1[0-2])$/.test(value) && value <= currentMonth(now) ? value : lastMonth(now);
}

export function monthLabel(month: string): string {
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
}

export function addTotals(rows: readonly ListenTotals[]): ListenTotals {
  return rows.reduce<ListenTotals>((sum, row) => ({
    scans: sum.scans + row.scans, plays: sum.plays + row.plays, completed: sum.completed + row.completed,
  }), { scans: 0, plays: 0, completed: 0 });
}

/** CSV for Excel, Numbers and Google Sheets. */
export function reportCsv({ month, rows }: PartnerReport): string {
  const cell = (value: string | number) => {
    if (typeof value === "number") return String(value);
    // A leading = + - @ would run as a formula in a spreadsheet.
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /[",;\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  return `\uFEFF${[
    ["Month", "Place", "Language", "QR scans", "Audio plays", "Completed plays"],
    ...rows.map((row) => [month, row.name, row.language, row.scans, row.plays, row.completed]),
  ].map((line) => line.map(cell).join(",")).join("\r\n")}\r\n`;
}

export function reportCsvResponse(report: PartnerReport, partnerSlug: string): Response {
  return new Response(reportCsv(report), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="citywalk-${partnerSlug.replace(/[^a-z0-9-]/g, "")}-${report.month}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
