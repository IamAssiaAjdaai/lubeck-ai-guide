import Link from "next/link";
import { notFound } from "next/navigation";

import { saveAndSendPartnerPlaceAction, updatePartnerPlaceAction } from "@/app/partner/actions";
import { AdminFormShell } from "@/components/admin/AdminContentForms";
import { PartnerPhotoForm } from "@/components/partner/PartnerPhotoForm";
import { PartnerPlaceEditor } from "@/components/partner/PartnerPlaceEditor";
import { PartnerPlaceFields } from "@/components/partner/PartnerPlaceFields";
import { PortalNotice, PortalPhotos, ReviewState } from "@/components/partner/PartnerPortalUi";
import { CmsContentNotFoundError } from "@/lib/admin/content/repository.server";
import { withPartnerPageAccess } from "@/lib/admin/pageAuthorization.server";
import { locales, type Locale } from "@/lib/i18n";
import { formatOpeningHours } from "@/lib/content/practicalInfo";
import { requirePartner } from "@/lib/partners/access.server";
import { getPortalPlace } from "@/lib/partners/portal.server";

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });

export default async function PartnerPlacePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; language?: string; saved?: string; sent?: string }>;
}) {
  const [{ id: rawId }, query] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) notFound();
  const [{ partner }, { canAddPhotos, canEdit, missing, photos, place }] = await withPartnerPageAccess(Promise.all([requirePartner(), getPortalPlace(id)])).catch((error: unknown) => {
    if (error instanceof CmsContentNotFoundError) notFound();
    throw error;
  });
  const firstPhoto = photos.find((photo) => photo.own && photo.status !== "uploading");
  const written = new Set<string>(place.localizations.map(({ locale }) => locale));
  const language: Locale = locales.find((locale) => locale === query.language) ??
    locales.find((locale) => locale === "en" && written.has(locale)) ?? locales.find((locale) => written.has(locale)) ?? "en";
  const localization = place.localizations.find(({ locale }) => locale === language);
  const title = (place.localizations.find(({ locale }) => locale === "en") ?? place.localizations[0])?.name ?? place.slug;

  return <>
    <Link className="text-sm font-bold text-primary" href="/partner">← Back to your page</Link>
    <h1 className="mt-3 text-3xl font-extrabold tracking-tight">{title}</h1>
    <ReviewState live={Boolean(place.publishedRevision) && place.publicationStatus !== "archived"} status={place.publicationStatus} />
    <PortalNotice error={query.error} saved={query.saved} sent={query.sent} />

    {canEdit && place.publicationStatus === "draft" && missing.length > 0 ? <section className="surface-card mt-6 p-5 sm:p-7">
      <h2 className="text-lg font-bold">Before you can send this</h2>
      <p className="mt-2 text-sm">Still missing in the saved draft:</p>
      <ul className="mt-2 list-disc space-y-1 ps-5 text-sm">{missing.map((item) => <li key={item.id}>{item.label}. {item.detail}</li>)}</ul>
    </section> : null}

    <div className="mt-8 flex flex-wrap items-center gap-2">
      <nav aria-label="Language" className="flex flex-wrap gap-2">
        {locales.filter((locale) => written.has(locale) || locale === language).map((locale) => <Link aria-current={locale === language ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-bold ${locale === language ? "border-primary bg-primary text-white" : "border-border bg-white"}`} href={`/partner/places/${id}?language=${locale}`} key={locale}>
          {languageNames.of(locale)}{written.has(locale) ? "" : " (new)"}
        </Link>)}
      </nav>
      {canEdit ? <form action={`/partner/places/${id}`} className="flex items-center gap-2">
        <select aria-label="Add a language" className="min-h-11 rounded-xl border border-border bg-white px-3 text-sm" defaultValue="" key={language} name="language" required>
          <option disabled value="">Add a language</option>
          {locales.filter((locale) => !written.has(locale) && locale !== language).map((locale) => <option key={locale} value={locale}>{languageNames.of(locale)}</option>)}
        </select>
        <button className="button-secondary min-h-11 px-4" type="submit">Add</button>
      </form> : null}
    </div>
    {canEdit
      ? <PartnerPlaceEditor
        action={updatePartnerPlaceAction.bind(null, id)}
        initial={{
          address: place.practicalInfo?.address ?? "",
          admissionPrice: place.practicalInfo?.admissionPrice ?? "",
          category: place.category,
          description: localization?.description ?? "",
          durationMinutes: String(place.durationMinutes ?? ""),
          environment: place.environment,
          name: localization?.name ?? "",
          openingHours: formatOpeningHours(place.practicalInfo?.openingHours),
          openingHoursNote: place.practicalInfo?.openingHoursNote ?? "",
          phone: place.practicalInfo?.phone ?? "",
          pricing: place.pricing,
          shortDescription: localization?.shortDescription ?? "",
          story: localization?.story ?? "",
          website: place.practicalInfo?.website ?? "",
        }}
        key={language}
        partnerName={partner.name}
        photoUrl={firstPhoto ? `/api/partner/media/${firstPhoto.id}/image` : undefined}
        saveAndSendAction={place.publicationStatus === "draft" ? saveAndSendPartnerPlaceAction.bind(null, id) : undefined}
      >
        <PartnerPlaceFields locale={language} localization={localization} place={place} />
      </PartnerPlaceEditor>
      : <AdminFormShell action={updatePartnerPlaceAction.bind(null, id)} key={language} readOnly readOnlyReason={place.publicationStatus === "in_review" || place.publicationStatus === "approved" ? "Waiting for review. You can edit again after CITYWALK has checked it." : "This place cannot be changed right now."} submitLabel="Save draft">
        <PartnerPlaceFields locale={language} localization={localization} place={place} />
      </AdminFormShell>}

    <section className="surface-card mt-6 p-5 sm:p-7" id="photos">
      <h2 className="text-lg font-bold">Photos</h2>
      <p className="mt-2 text-sm text-text-secondary">CITYWALK checks every photo separately before travelers see it.</p>
      <PortalPhotos photos={photos} />
      {canAddPhotos ? <PartnerPhotoForm placeId={id} /> : null}
    </section>
  </>;
}
