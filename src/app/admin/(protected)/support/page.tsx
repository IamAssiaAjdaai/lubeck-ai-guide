import { Check } from "lucide-react";

import { HelpPanel } from "@/components/admin/HelpPanel";
import { relativeTime } from "@/lib/admin/activity/activity";
import { requireStaff } from "@/lib/admin/authorization.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { hasActiveStaffCapability } from "@/lib/admin/permissions";
import { FEEDBACK_AREA_LABELS, listRecentAppFeedback } from "@/lib/admin/support/appFeedback.server";
import { listOpenProblemReports } from "@/lib/admin/support/problemReports.server";

import { resolveProblemReportAction } from "../support-actions";

/** Help for everyone; the problem-report inbox only for super admins (#517). */
export default async function AdminSupportPage() {
  const { staff } = await withAdminPageAccess(requireStaff());
  const isSuperAdmin = hasActiveStaffCapability(staff, "staff:manage_super_admin");
  const reports = isSuperAdmin ? await withAdminPageAccess(listOpenProblemReports()) : [];
  const feedback = isSuperAdmin ? await withAdminPageAccess(listRecentAppFeedback()) : [];
  const now = new Date();
  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="eyebrow">Help</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Help & quality guide</h1>
      </header>
      <HelpPanel defaultOpen />
      {isSuperAdmin ? (
        <section aria-labelledby="reports-title">
          <h2 className="text-lg font-extrabold" id="reports-title">Problem reports <span className="text-text-secondary">({reports.length} open)</span></h2>
          {reports.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-border bg-white p-6 text-sm text-text-secondary">No open reports.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {reports.map((report) => (
                <li className="rounded-2xl border border-border bg-white p-4" key={report.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="whitespace-pre-line text-sm">{report.message}</p>
                      <p className="mt-2 text-xs text-text-secondary">
                        {report.reporterName ?? "Former staff member"} · {relativeTime(report.createdAt, now)} · <code className="break-all">{report.pagePath}</code>
                      </p>
                    </div>
                    <form action={resolveProblemReportAction.bind(null, report.id)}>
                      <button className="button-secondary min-h-11 px-3 text-sm" type="submit"><Check aria-hidden="true" size={16} /> Resolve</button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
      {isSuperAdmin ? (
        <section aria-labelledby="feedback-title">
          <h2 className="text-lg font-extrabold" id="feedback-title">Traveler feedback <span className="text-text-secondary">(latest {feedback.length})</span></h2>
          <p className="mt-1 text-sm text-text-secondary">Sent from the app. Messages carry no account, address or device id.</p>
          {feedback.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-border bg-white p-6 text-sm text-text-secondary">No feedback yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {feedback.map((item) => (
                <li className="rounded-2xl border border-border bg-white p-4" key={item.id}>
                  <p className="text-sm font-bold">
                    {FEEDBACK_AREA_LABELS[item.area] ?? item.area}
                    {item.rating ? <span className="ml-2 font-normal text-text-secondary">{item.rating} of 5 stars</span> : null}
                  </p>
                  <p className="mt-2 whitespace-pre-line text-sm">{item.message}</p>
                  <p className="mt-2 text-xs text-text-secondary">
                    {relativeTime(item.createdAt, now)}
                    {item.locale ? ` · ${item.locale}` : ""}
                    {item.platform ? ` · ${item.platform}` : ""}
                    {item.appVersion ? ` · v${item.appVersion}` : ""}
                    {item.screen ? <> · <code className="break-all">{item.screen}</code></> : null}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
