import Link from "next/link";
import { notFound } from "next/navigation";

import {
  attachPartnerContentAction,
  detachPartnerContentAction,
  publishPartnerAction,
  returnPartnerAction,
  setPartnershipEndedAction,
  submitPartnerAction,
  updatePartnerAction,
} from "@/app/admin/(protected)/partners/actions";
import { AdminFormShell, AdminNotice } from "@/components/admin/AdminContentForms";
import { AdminPageHeader, StatusBadge } from "@/components/admin/AdminContentUi";
import { ConfirmSubmitButton } from "@/components/admin/ConfirmSubmitButton";
import { PartnerFields } from "@/components/admin/PartnerFields";
import { QrCodeDetails } from "@/components/partner/QrCodeDetails";
import { requireStaff } from "@/lib/admin/authorization.server";
import { CmsContentNotFoundError } from "@/lib/admin/content/repository.server";
import { listAuthorizedPlaces, listAuthorizedTours } from "@/lib/admin/content/service.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { hasCityCapability } from "@/lib/admin/permissions";
import { formatOpeningHours } from "@/lib/content/practicalInfo";
import type { PublicPartner } from "@/lib/partners/types";
import { loadPartnerQrCodes, type ContentQrCode } from "@/lib/partners/qrCodes.server";
import { getAuthorizedPartner } from "@/lib/partners/service.server";

type ContentItem = Readonly<{ id: number; label: string; status: string; partnerId: number | null }>;

export default async function PartnerPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const [{ id: rawId }, query] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const [{ partner, logoOptions, live }, places, tours, admin] = await withAdminPageAccess(Promise.all([
    getAuthorizedPartner(id), listAuthorizedPlaces(), listAuthorizedTours(), requireStaff(),
  ])).catch((error: unknown) => {
    if (error instanceof CmsContentNotFoundError) notFound();
    throw error;
  });
  const qrCodes = await loadPartnerQrCodes(id);
  const can = (capability: "partners:manage" | "publishing:review" | "publishing:publish") =>
    hasCityCapability(admin.staff, partner.cityId, capability);
  const canManage = can("partners:manage");
  const canPublish = can("publishing:review") && can("publishing:publish");
  const status = partner.publicationStatus;
  const placeItems: ContentItem[] = places.filter(({ cityId }) => cityId === partner.cityId).map((place) => ({
    id: place.id, status: place.publicationStatus, partnerId: place.partnerId,
    label: preferred(place.localizations)?.name ?? place.slug,
  }));
  const tourItems: ContentItem[] = tours.filter(({ cityId }) => cityId === partner.cityId).map((tour) => ({
    id: tour.id, status: tour.publicationStatus, partnerId: tour.partnerId,
    label: preferred(tour.localizations)?.title ?? tour.slug,
  }));

  return <section>
    <Link className="text-sm font-bold text-primary" href="/admin/partners">← Back to partners</Link>
    <AdminPageHeader description="Every change to this profile is reviewed before travelers see it." eyebrow="Partner" title={partner.name} />
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <StatusBadge status={status} />
      {partner.endedAt ? <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">Partnership ended</span> : null}
      <Link className="button-secondary min-h-11 px-4" href={`/admin/partners/${id}/report`}>Monthly report</Link>
    </div>
    <AdminNotice error={query.error} saved={query.saved} />

    <div className="surface-card mt-6 p-5 text-sm">
      <h2 className="text-lg font-bold">What travelers see now</h2>
      {partner.endedAt
        ? <p className="mt-2 text-text-secondary">The partnership ended on {partner.endedAt.toISOString().slice(0, 10)}. The name, logo and contact details are hidden. Places and walks stay published.</p>
        : live
          ? <ProfileSummary logo={live.logo ? "Visible" : partner.publishedProfile?.logoMediaAssetId ? "Hidden: check in Media that it is approved and public" : undefined} profile={live} />
          : <p className="mt-2 text-text-secondary">Nothing yet. The name, logo and contact details appear after the first approval.</p>}
      {live && !partner.endedAt && status !== "published" ? <p className="mt-3 font-semibold">The changes below are not public yet.</p> : null}
    </div>

    <AdminFormShell action={updatePartnerAction.bind(null, id)} readOnly={!canManage} readOnlyReason="Your role can view partners but not change them." submitLabel="Save draft">
      <PartnerFields cities={[]} logoOptions={logoOptions} partner={partner} />
      {partner.logoMediaAssetId ? <Link className="text-sm font-bold text-primary underline underline-offset-4" href={`/admin/media/${partner.logoMediaAssetId}`}>Open the saved logo</Link> : null}
    </AdminFormShell>

    <section className="surface-card mt-6 p-5 sm:p-7">
      <h2 className="text-lg font-bold">Review and publish</h2>
      <p className="mt-2 text-sm text-text-secondary">{reviewHint(status, canPublish)}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {status === "draft" && canManage ? <form action={submitPartnerAction.bind(null, id)}><button className="button-primary min-h-11 px-4" type="submit">Send for review</button></form> : null}
        {status === "in_review" && canPublish ? <form action={publishPartnerAction.bind(null, id)}>
          <input name="expectedUpdatedAt" type="hidden" value={partner.updatedAt.toISOString()} />
          <button className="button-primary min-h-11 px-4" type="submit">Approve &amp; publish</button>
        </form> : null}
        {status === "in_review" && can("publishing:review") ? <form action={returnPartnerAction.bind(null, id)}><button className="button-secondary min-h-11 px-4" type="submit">Return to draft</button></form> : null}
      </div>
    </section>

    <PartnerContent canAttach={canManage && !partner.endedAt} canManage={canManage} items={placeItems} kind="place" partnerId={id} qrCodes={qrCodes.places} title="Places" />
    <PartnerContent canAttach={canManage && !partner.endedAt} canManage={canManage} items={tourItems} kind="tour" partnerId={id} qrCodes={qrCodes.tours} title="Walks" />

    {canManage ? <section className="surface-card mt-6 p-5 sm:p-7">
      <h2 className="text-lg font-bold">Partnership</h2>
      <p className="mt-2 text-sm text-text-secondary">{partner.endedAt
        ? "Resuming shows the last approved name, logo and contact details again."
        : "Ending the partnership hides the name, logo and contact details. Places and walks stay published until you change them yourself."}</p>
      <form action={setPartnershipEndedAction.bind(null, id, !partner.endedAt)} className="mt-4">
        {partner.endedAt
          ? <button className="button-secondary min-h-11 px-4" type="submit">Resume partnership</button>
          : <ConfirmSubmitButton className="min-h-11 rounded-xl border border-red-200 px-4 text-sm font-bold text-red-700" confirmation={`End the partnership with ${partner.name}? The branding disappears; places and walks stay published.`}>End partnership</ConfirmSubmitButton>}
      </form>
    </section> : null}
  </section>;
}

function PartnerContent({ canAttach, canManage, items, kind, partnerId, qrCodes, title }: Readonly<{
  canAttach: boolean; canManage: boolean; items: readonly ContentItem[]; kind: "place" | "tour"; partnerId: number; title: string;
  qrCodes: ReadonlyMap<number, ContentQrCode>;
}>) {
  const owned = items.filter((item) => item.partnerId === partnerId);
  const free = items.filter((item) => item.partnerId === null);
  const singular = kind === "place" ? "place" : "walk";
  return <section className="surface-card mt-6 p-5 sm:p-7">
    <h2 className="text-lg font-bold">{title}</h2>
    <p className="mt-2 text-sm text-text-secondary">Each {singular} keeps its own review. Attaching it here does not publish it.</p>
    {owned.length === 0 ? <p className="mt-4 text-sm">No {singular}s attached.</p> : <ul className="mt-4 divide-y divide-border">
      {owned.map((item) => <li className="flex flex-wrap items-center gap-3 py-3" key={item.id}>
        <Link className="font-bold text-primary underline underline-offset-4" href={`/admin/${kind}s/${item.id}`}>{item.label}</Link>
        <StatusBadge status={item.status} />
        {canManage ? <form action={detachPartnerContentAction.bind(null, partnerId, kind, item.id)} className="ml-auto">
          <button aria-label={`Remove ${item.label} from partner`} className="button-secondary min-h-11 px-4" type="submit">Remove</button>
        </form> : null}
        <QrCodeDetails code={qrCodes.get(item.id)} kind={kind} name={item.label} />
      </li>)}
    </ul>}
    {canAttach && free.length > 0 ? <form action={attachPartnerContentAction.bind(null, partnerId, kind)} className="mt-4 flex flex-wrap items-end gap-3">
      <label className="grid min-w-60 flex-1 gap-2 text-sm font-semibold">Add a {singular}
        <select className="min-h-11 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm font-normal" defaultValue="" name="contentId" required>
          <option disabled value="">Choose a {singular}</option>
          {free.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>
      <button className="button-secondary min-h-11 px-4" type="submit">Add {singular}</button>
    </form> : null}
  </section>;
}

function ProfileSummary({ logo, profile }: Readonly<{ logo?: string; profile: PublicPartner }>) {
  const { contact } = profile;
  const rows = [
    ["Name", profile.name], ["Type", profile.type], ["Logo", logo], ["Address", contact?.address], ["Phone", contact?.phone],
    ["Website", contact?.website], ["Opening hours", formatOpeningHours(contact?.openingHours)], ["Hours note", contact?.openingHoursNote],
  ].filter((row): row is [string, string] => Boolean(row[1]));
  return <dl className="mt-3 grid gap-3 sm:grid-cols-2">
    {rows.map(([label, value]) => <div key={label}><dt className="text-xs font-bold text-text-secondary">{label}</dt><dd className="whitespace-pre-line break-words">{value}</dd></div>)}
  </dl>;
}

function reviewHint(status: string, canPublish: boolean): string {
  if (status === "published") return "The saved profile is approved. Saving a change starts a new review.";
  if (status === "in_review") return canPublish ? "Check the profile above, then approve it or return it to draft." : "Waiting for a reviewer.";
  return "Save your changes first, then send the profile for review.";
}

function preferred<T extends Readonly<{ locale: string }>>(rows: readonly T[]): T | undefined {
  return rows.find(({ locale }) => locale === "en") ?? rows.find(({ locale }) => locale === "de") ?? rows[0];
}
