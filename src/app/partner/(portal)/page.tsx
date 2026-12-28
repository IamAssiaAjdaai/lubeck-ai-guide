import Link from "next/link";

import { savePartnerProfileAction, submitPartnerProfileAction } from "@/app/partner/actions";
import { AdminFormShell } from "@/components/admin/AdminContentForms";
import { StatusBadge } from "@/components/admin/AdminContentUi";
import { PartnerPhotoForm } from "@/components/partner/PartnerPhotoForm";
import { PortalField, portalInputClass, PortalNotice, PortalPhotos, ReviewState } from "@/components/partner/PartnerPortalUi";
import { QrCodeDetails } from "@/components/partner/QrCodeDetails";
import { withPartnerPageAccess } from "@/lib/admin/pageAuthorization.server";
import { formatOpeningHours } from "@/lib/content/practicalInfo";
import { getPortalOverview } from "@/lib/partners/portal.server";
import { loadPartnerQrCodes } from "@/lib/partners/qrCodes.server";

export default async function PartnerHomePage({ searchParams }: {
  searchParams: Promise<{ error?: string; saved?: string; sent?: string }>;
}) {
  const [overview, query] = await Promise.all([withPartnerPageAccess(getPortalOverview()), searchParams]);
  const { canEdit, live, logoOptions, partner, photos, places, role, tours } = overview;
  const qrCodes = await loadPartnerQrCodes(partner.id);
  const editor = role === "partner_editor";
  const contact = partner.contact;
  const liveRows = [
    ["Name", live?.name], ["Address", live?.contact?.address], ["Phone", live?.contact?.phone], ["Website", live?.contact?.website],
    ["Opening hours", formatOpeningHours(live?.contact?.openingHours)], ["Hours note", live?.contact?.openingHoursNote],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return <div className="max-w-4xl">
    <h1 className="text-3xl font-extrabold tracking-tight">Your page</h1>
    <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">{editor
      ? "Prepare your profile, places and photos here. CITYWALK reviews every change before travelers see it."
      : "What travelers see now. Your account can read but not change anything."}</p>
    {partner.endedAt ? <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">The partnership has ended. Your name, logo and contact details are hidden from travelers, and nothing can be changed here.</p> : null}
    <Link className="button-secondary mt-5 min-h-11 px-4" href="/partner/report">Monthly report</Link>
    <PortalNotice {...query} />

    <section className="surface-card mt-6 p-5 sm:p-7">
      <h2 className="text-lg font-bold">What travelers see now</h2>
      {live ? <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        {live.logo
          // eslint-disable-next-line @next/next/no-img-element -- same public file the app shows
          ? <div><dt className="text-xs font-bold text-text-secondary">Logo</dt><dd><img alt={`${live.name} logo`} className="mt-1 max-h-16 max-w-40 object-contain" src={live.logo.url} /></dd></div>
          : null}
        {liveRows.map(([label, value]) => <div className="min-w-0" key={label}><dt className="text-xs font-bold text-text-secondary">{label}</dt><dd className="break-words whitespace-pre-line">{value}</dd></div>)}
      </dl> : <p className="mt-2 text-sm text-text-secondary">{partner.endedAt ? "Nothing." : "Nothing yet. Your name, logo and contact details appear after the first approval."}</p>}
    </section>

    {editor ? <section aria-labelledby="profile-heading" className="mt-8">
      <h2 className="text-xl font-bold" id="profile-heading">Profile</h2>
      <ReviewState live={Boolean(live)} status={partner.publicationStatus} />
      {canEdit && partner.publicationStatus === "draft" ? <form action={submitPartnerProfileAction} className="mt-4">
        <p className="mb-3 text-sm text-text-secondary">Save your changes first, then send the saved draft.</p>
        <button className="button-primary min-h-11 px-5" type="submit">Send profile for review</button>
      </form> : null}
      <AdminFormShell action={savePartnerProfileAction} readOnly={!canEdit} readOnlyReason="The partnership has ended." submitLabel="Save profile draft">
        {partner.publicationStatus === "in_review" ? <p className="text-sm text-text-secondary">If you save a change now, send the profile for review again.</p> : null}
        <input name="expectedUpdatedAt" type="hidden" value={partner.updatedAt.toISOString()} />
        <PortalField label="Name"><input autoComplete="off" className={portalInputClass} defaultValue={partner.name} maxLength={120} name="name" required /></PortalField>
        <PortalField hint="Upload the logo under Photos first. You can choose it here once CITYWALK has approved it." label="Logo">
          <select className={portalInputClass} defaultValue={partner.logoMediaAssetId ?? ""} name="logoMediaAssetId">
            <option value="">No logo</option>
            {partner.logoMediaAssetId && !logoOptions.some(({ id }) => id === partner.logoMediaAssetId) ? <option value={partner.logoMediaAssetId}>Current logo</option> : null}
            {logoOptions.map((photo) => <option key={photo.id} value={photo.id}>{photo.filename}</option>)}
          </select>
        </PortalField>
        <div className="grid gap-5 sm:grid-cols-2">
          <PortalField label="Address"><input autoComplete="off" className={portalInputClass} defaultValue={contact?.address} maxLength={300} name="address" /></PortalField>
          <PortalField label="Phone"><input autoComplete="off" className={portalInputClass} defaultValue={contact?.phone} maxLength={30} name="phone" type="tel" /></PortalField>
          <PortalField label="Website"><input className={portalInputClass} defaultValue={contact?.website} maxLength={500} name="website" placeholder="https://" type="url" /></PortalField>
          <PortalField label="Opening hours note"><input className={portalInputClass} defaultValue={contact?.openingHoursNote} maxLength={500} name="openingHoursNote" /></PortalField>
        </div>
        <PortalField label="Opening hours (one line per day or range)">
          <textarea className={`${portalInputClass} min-h-24 font-mono`} defaultValue={formatOpeningHours(contact?.openingHours)} name="openingHours" placeholder={"Mon-Fri 10:00-18:00\nSat 10:00-13:00"} />
        </PortalField>
      </AdminFormShell>
    </section> : null}

    <section className="surface-card mt-8 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{editor ? "Places" : "Published places"}</h2>
        {canEdit ? <Link className="button-primary min-h-11 px-5" href="/partner/places/new">Add place</Link> : null}
      </div>
      {places.length === 0 ? <p className="mt-4 text-sm">No places yet.</p> : <ul className="mt-4 divide-y divide-border">
        {places.map((place) => <li className="flex flex-wrap items-center gap-3 py-3 text-sm" key={place.id}>
          {editor ? <Link className="font-bold text-primary underline underline-offset-4" href={`/partner/places/${place.id}`}>{place.name}</Link> : <span className="font-bold">{place.name}</span>}
          {editor ? <StatusBadge status={place.status} /> : null}
          {editor && place.live && place.status !== "published" ? <span className="text-text-secondary">An approved version is live</span> : null}
          <QrCodeDetails code={qrCodes.places.get(place.id)} kind="place" name={place.name} />
        </li>)}
      </ul>}
    </section>

    {tours.length > 0 ? <section className="surface-card mt-6 p-5 sm:p-7">
      <h2 className="text-lg font-bold">{editor ? "Walks" : "Published walks"}</h2>
      {editor ? <p className="mt-2 text-sm text-text-secondary">CITYWALK builds the walks. Contact CITYWALK if a walk needs a change.</p> : null}
      <ul className="mt-4 divide-y divide-border">
        {tours.map((tour) => <li className="flex flex-wrap items-center gap-3 py-3 text-sm" key={tour.id}><span className="font-bold">{tour.title}</span>{editor ? <StatusBadge status={tour.status} /> : null}<QrCodeDetails code={qrCodes.tours.get(tour.id)} kind="tour" name={tour.title} /></li>)}
      </ul>
    </section> : null}

    {editor ? <section className="surface-card mt-6 p-5 sm:p-7">
      <h2 className="text-lg font-bold">Photos</h2>
      <p className="mt-2 text-sm text-text-secondary">Logo and general photos. For photos of one place, open that place.</p>
      <PortalPhotos photos={photos.map((photo) => ({ ...photo, own: true }))} />
      {canEdit ? <PartnerPhotoForm /> : null}
    </section> : null}
  </div>;
}
