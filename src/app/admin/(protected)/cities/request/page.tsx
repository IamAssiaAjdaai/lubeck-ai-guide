import Link from "next/link";
import { redirect } from "next/navigation";

import { AdminFormShell } from "@/components/admin/AdminContentForms";
import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { requireStaff } from "@/lib/admin/authorization.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { canCreateCity } from "@/lib/admin/permissions";

import { requestCityAction } from "./actions";

const ERRORS: Record<string, string> = {
  INVALID_INPUT: "Enter a city name (2–80 characters). The note can be up to 1,000 characters.",
  NO_RECIPIENT: "There is no active super admin to receive the request. Contact your CITYWALK administrator directly.",
  EMAIL_UNAVAILABLE: "Email is not configured on this environment, so the request could not be sent.",
  FAILED: "The request could not be sent. Try again in a moment.",
};

export default async function RequestCityPage({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const [query, admin] = await withAdminPageAccess(Promise.all([searchParams, requireStaff()]));
  if (canCreateCity(admin.staff)) redirect("/admin/cities/new");
  const error = query.error ? (ERRORS[query.error] ?? ERRORS.FAILED) : undefined;

  return <section>
    <Link className="text-sm font-bold text-primary" href="/admin/cities">← Back to cities</Link>
    <AdminPageHeader
      description="Only super admins open new city workspaces. Tell them which city you want to work on; they will be emailed and can add you to its staff scope."
      eyebrow="Cities"
      title="Request a city"
    />
    {query.sent ? (
      <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
        Request sent. A super admin will review it; you will see the city in your list once you are added to it.
      </p>
    ) : null}
    {error ? <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p> : null}
    <AdminFormShell action={requestCityAction} submitLabel="Send request">
      <label className="block text-sm font-semibold">City name
        <input className="mt-2 min-h-11 w-full rounded-xl border border-border px-3 font-normal" maxLength={80} minLength={2} name="cityName" required />
      </label>
      <label className="block text-sm font-semibold">Country <span className="font-normal text-text-secondary">(optional)</span>
        <input className="mt-2 min-h-11 w-full rounded-xl border border-border px-3 font-normal" maxLength={80} name="country" />
      </label>
      <label className="block text-sm font-semibold">Why this city? <span className="font-normal text-text-secondary">(optional)</span>
        <textarea className="mt-2 min-h-28 w-full rounded-xl border border-border px-3 py-2 font-normal" maxLength={1000} name="note" />
      </label>
    </AdminFormShell>
  </section>;
}
