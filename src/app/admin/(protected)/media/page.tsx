import { FileImage, Plus } from "lucide-react";
import Link from "next/link";

import { AdminNotice } from "@/components/admin/AdminContentForms";
import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { ContentList, FilterSelect, ListToolbar, ResultCount, type ListRow } from "@/components/admin/AdminListUi";
import { MediaRowActions } from "@/components/admin/MediaRowActions";
import { requireStaff } from "@/lib/admin/authorization.server";
import { listAuthorizedCities } from "@/lib/admin/content/service.server";
import { matchesListQuery } from "@/lib/admin/listing";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { hasCapabilityInSomeCity, hasCityCapability } from "@/lib/admin/permissions";
import { isLocale } from "@/lib/i18n";
import { listAuthorizedMediaAssets } from "@/lib/media/service.server";

const KIND_OPTIONS = [["", "All kinds"], ["image", "Photos"], ["audio", "Audio"], ["video", "Video"], ["document", "Documents"]] as const;
const STATUS_OPTIONS = [["", "Any status"], ["uploading", "Uploading"], ["pending_review", "Pending review"], ["approved", "Approved"], ["rejected", "Rejected"], ["archived", "Archived"]] as const;

export default async function MediaLibraryPage({ searchParams }: Readonly<{
  searchParams: Promise<{ error?: string; saved?: string; q?: string; kind?: string; status?: string; locale?: string; city?: string }>;
}>) {
  const query = await searchParams;
  const [authorizedAssets, cities, admin] = await withAdminPageAccess(Promise.all([
    listAuthorizedMediaAssets(),
    listAuthorizedCities(),
    requireStaff(),
  ]));
  const cityScoped = Boolean(query.city);
  const inCity = authorizedAssets.filter((asset) => !cityScoped || String(asset.cityId) === query.city);
  const assets = inCity.filter((asset) =>
    matchesListQuery(query.q, [asset.originalFilename, asset.assetKey]) &&
    (!query.kind || asset.kind === query.kind) &&
    (!query.status || asset.approvalStatus === query.status) &&
    (!query.locale || asset.locale === query.locale));
  const cityName = (id: number) => {
    const city = cities.find((candidate) => candidate.id === id);
    return city?.localizations[0]?.name ?? city?.name ?? `City #${id}`;
  };
  const uploadHref = cityScoped ? `/admin/media/new?cityId=${query.city}` : "/admin/media/new";
  const canUpload = cityScoped
    ? hasCityCapability(admin.staff, Number(query.city), "media:manage")
    : hasCapabilityInSomeCity(admin.staff, "media:manage");
  const locales = [...new Set(authorizedAssets.flatMap(({ locale }) => isLocale(locale) ? [locale] : []))].sort();
  const clearHref = cityScoped ? `/admin/media?city=${query.city}` : "/admin/media";
  const now = new Date();

  const rows: ListRow[] = assets.map((asset) => ({
    key: asset.id,
    href: `/admin/media/${asset.id}`,
    title: asset.originalFilename,
    subtitle: cityScoped ? undefined : cityName(asset.cityId),
    status: asset.approvalStatus,
    updatedAt: asset.updatedAt,
    cells: [
      <span className="capitalize" key="kind">{asset.kind}</span>,
      asset.locale ? asset.locale.toUpperCase() : "Any",
      asset.usageCount ? `${asset.usageCount}×` : "Unused",
    ],
    actions: <MediaRowActions
      assetId={asset.id}
      canManage={hasCityCapability(admin.staff, asset.cityId, "media:manage")}
      canReview={hasCityCapability(admin.staff, asset.cityId, "publishing:review") || hasCityCapability(admin.staff, asset.cityId, "publishing:publish")}
      hasStoredObject={Boolean(asset.objectKey)}
      sourceType={asset.sourceType}
      status={asset.approvalStatus}
      usageCount={asset.usageCount}
    />,
  }));

  return <section>
    <AdminPageHeader
      actionHref={canUpload ? uploadHref : undefined}
      actionLabel="Add media"
      description={cityScoped ? "Photos, audio and video for this city. Add media, review it, then reuse it across places and walks." : "Media across all your cities. Open a city workspace for the simplest flow."}
      eyebrow={cityScoped ? `${cityName(Number(query.city))} · City workspace` : "All cities"}
      title="Media"
    />
    <AdminNotice error={query.error} saved={query.saved} />

    {inCity.length === 0 ? (
      <div className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-border bg-white p-7">
        <FileImage aria-hidden="true" className="text-primary" size={24} />
        <h2 className="text-lg font-extrabold">No media yet</h2>
        <p className="text-sm text-text-secondary">{canUpload ? "Add the first photo, audio clip or video for this city." : "Media appear here once an editor uploads them."}</p>
        {canUpload ? <Link className="button-primary inline-flex min-h-11 items-center gap-2 px-4" href={uploadHref}><Plus aria-hidden="true" size={16} /> Add media</Link> : null}
      </div>
    ) : (
      <>
        <ListToolbar active={Boolean(query.q || query.kind || query.status || query.locale)} city={query.city} clearHref={clearHref} query={query.q} searchLabel="Search media">
          <FilterSelect label="Kind filter" name="kind" options={KIND_OPTIONS} value={query.kind} />
          <FilterSelect label="Status filter" name="status" options={STATUS_OPTIONS} value={query.status} />
          {!cityScoped && cities.length > 1 ? <FilterSelect label="City filter" name="city" options={[["", "All cities"], ...cities.map((city) => [String(city.id), cityName(city.id)] as const)]} /> : null}
          {locales.length > 0 ? <FilterSelect label="Language filter" name="locale" options={[["", "Any language"], ...locales.map((locale) => [locale, locale.toUpperCase()] as const)]} value={query.locale} /> : null}
        </ListToolbar>
        <ResultCount noun="media" shown={assets.length} total={inCity.length} />
        {assets.length === 0
          ? <p className="mt-3 rounded-2xl border border-border bg-white p-6 text-sm text-text-secondary">No media match these filters. <Link className="font-semibold text-primary" href={clearHref}>Clear filters</Link></p>
          : <ContentList caption="Media" columns={["Kind", "Language", "Used"]} now={now} rows={rows} />}
      </>
    )}
  </section>;
}
