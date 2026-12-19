import { PrintButton } from "@/components/partner/PrintButton";
import { addTotals, monthLabel, type ListenTotals, type PartnerReport } from "@/lib/partners/report";

const COLUMNS = [["scans", "QR scans"], ["plays", "Audio plays"], ["completed", "Completed plays"]] as const;

export function PartnerReportView({ csvPath, partnerName, report }: Readonly<{ csvPath: string; partnerName: string; report: PartnerReport }>) {
  const { month, months, rows, running, total } = report;
  const languages = [...Map.groupBy(rows, ({ language }) => language)]
    .map(([language, group]) => ({ key: language, label: language, ...addTotals(group) }))
    .sort((a, b) => b.plays - a.plays || b.scans - a.scans);
  const places = [...Map.groupBy(rows, ({ placeId }) => placeId)]
    .map(([placeId, group]) => ({ key: placeId, label: group[0]!.name, ...addTotals(group) }));
  return <>
    {/* Only the report itself belongs on paper, not the page around it. */}
    <style>{"@media print{header,aside,nav,.no-print{display:none!important}main{padding:0!important;max-width:none!important}}"}</style>
    <h1 className="text-3xl font-extrabold tracking-tight">Report for {monthLabel(month)}</h1>
    <p className="mt-2 text-sm text-text-secondary">{partnerName}{running ? " · This month is not over yet, so the numbers still grow." : ""}</p>

    <div className="no-print mt-6 flex flex-wrap items-end gap-3">
      <form className="flex flex-wrap items-end gap-3">
        <label className="grid gap-2 text-sm font-semibold">Month
          <select className="min-h-11 rounded-xl border border-border bg-white px-3 py-2 text-sm font-normal" defaultValue={month} name="month">
            {months.map((value) => <option key={value} value={value}>{monthLabel(value)}</option>)}
          </select>
        </label>
        <button className="button-secondary min-h-11 px-4" type="submit">Show</button>
      </form>
      <a className="button-secondary min-h-11 px-4" href={`${csvPath}?month=${month}`}>Download CSV</a>
      <PrintButton />
    </div>

    <dl className="mt-6 grid gap-3 sm:grid-cols-3">
      {COLUMNS.map(([key, label]) => <div className="surface-card p-5" key={key}>
        <dt className="text-sm text-text-secondary">{label}</dt><dd className="mt-1 text-3xl font-extrabold tabular-nums">{total[key].toLocaleString("en")}</dd>
      </div>)}
    </dl>

    {rows.length === 0
      ? <p className="surface-card mt-6 p-5 text-sm">Nothing was counted in this month.</p>
      : <><TotalsTable caption="By place" heading="Place" rows={places} /><TotalsTable caption="By language" heading="Language" rows={languages} /></>}

    <p className="mt-6 max-w-2xl text-xs leading-5 text-text-secondary">A scan is counted when the QR code of a place opens in the app or on the web. A play is counted once per visit, and a completed play when the audio reaches its end. These are totals only: CITYWALK stores nothing about the visitors, so one person can be counted more than once. Plays without internet are not counted.</p>
  </>;
}

function TotalsTable({ caption, heading, rows }: Readonly<{
  caption: string; heading: string; rows: readonly (ListenTotals & Readonly<{ key: string | number; label: string }>)[];
}>) {
  return <section className="surface-card mt-6 overflow-x-auto p-5">
    <table className="w-full text-sm">
      <caption className="mb-3 text-left text-lg font-bold">{caption}</caption>
      <thead><tr className="border-b border-border text-left text-xs text-text-secondary">
        <th className="py-2 pr-3" scope="col">{heading}</th>
        {COLUMNS.map(([key, label]) => <th className="py-2 pl-3 text-right" key={key} scope="col">{label}</th>)}
      </tr></thead>
      <tbody>{rows.map((row) => <tr className="border-b border-border last:border-0" key={row.key}>
        <th className="py-3 pr-3 text-left font-semibold break-words" scope="row">{row.label}</th>
        {COLUMNS.map(([key]) => <td className="py-3 pl-3 text-right tabular-nums" key={key}>{row[key].toLocaleString("en")}</td>)}
      </tr>)}</tbody>
    </table>
  </section>;
}
