import { adminPlaceName } from "@/lib/admin/content/adminPlaceName";
import { MapPin, Plus } from "lucide-react";
import Link from "next/link";

import { AdminNotice } from "@/components/admin/AdminContentForms";
import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { ContentList, FilterSelect, ListToolbar, ResultCount, type ListRow } from "@/components/admin/AdminListUi";
import { ContentRowActions } from "@/components/admin/ContentRowActions";
import { requireStaff } from "@/lib/admin/authorization.server";
import { listAuthorizedCities, listAuthorizedPlaces } from "@/lib/admin/content/service.server";
import { localeProgress, matchesListQuery, missingReadiness, readinessScore } from "@/lib/admin/listing";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { getPlaceListSignals } from "@/lib/admin/placeListSignals.server";
import { hasCapabilityInSomeCity, hasCityCapability } from "@/lib/admin/permissions";

const STATUS_OPTIONS = [["", "Any status"], ["draft", "Draft"], ["in_review", "Waiting for review"], ["approved", "Approved"], ["published", "Published"], ["archived", "Archived"]] as const;
const CATEGORY_OPTIONS = [["", "All categories"], ["see", "See"], ["eat", "Eat"], ["fun", "Fun"]] as const;

export default async function PlacesPage({ searchParams }: { searchParams: Promise<{ error?: string; q?: string; category?: string; status?: string; city?: string }> }) {
  const query = await searchParams;
  const [authorizedPlaces, cities, admin] = await withAdminPageAccess(Promise.all([listAuthorizedPlaces(), listAuthorizedCities(), requireStaff()]));
  const inCity = authorizedPlaces.filter((place) => !query.city || place.city?.slug === query.city);
  const places = inCity.filter((place) =>
    matchesListQuery(query.q, [adminPlaceName(place, place.city?.slug), place.slug, ...place.localizations.map(({ name }) => name)]) &&
    (!query.category || place.category === query.category) &&
    (!query.status || place.publicationStatus === query.status));
  const signals = await getPlaceListSignals(places.map(({ id }) => id));
  const cityLocales = new Map(cities.map((city) => [city.id, city.localizations.length]));

  const selectedCity = query.city ? cities.find(({ slug }) => slug === query.city) : undefined;
  const cityName = selectedCity?.localizations[0]?.name ?? selectedCity?.name ?? query.city;
  const newHref = query.city ? `/admin/places/new?city=${query.city}` : "/admin/places/new";
  // Create actions follow the role and, inside a city workspace, that city's scope.
  const canCreate = selectedCity
    ? hasCityCapability(admin.staff, selectedCity.id, "places:manage")
    : !query.city && hasCapabilityInSomeCity(admin.staff, "places:manage");
  const filtering = Boolean(query.q || query.category || query.status);
  const now = new Date();

  const rows: ListRow[] = places.map((place) => {
    const title = adminPlaceName(place, place.city?.slug);
    const readiness = {
      image: Boolean(place.image) || signals.withMedia.has(place.id),
      source: signals.withSource.has(place.id),
      visitInfo: Boolean(place.statusVerifiedAt || place.visitNoteVerifiedAt),
    };
    const missing = missingReadiness(readiness);
    return {
      key: place.id,
      href: `/admin/places/${place.id}`,
      title,
      subtitle: query.city ? place.slug : `${place.slug} · ${place.city?.slug ?? ""}`,
      status: place.publicationStatus,
      updatedAt: place.updatedAt,
      cells: [
        <span className="capitalize" key="category">{place.category}</span>,
        localeProgress(place.localizations.length, cityLocales.get(place.cityId) ?? 0),
        <span key="ready" title={missing.length ? `Missing: ${missing.join(", ")}` : "Image, source and visit info present"}>
          {readinessScore(readiness)}/3{missing.length ? <span className="sr-only"> — missing {missing.join(", ")}</span> : null}
        </span>,
      ],
      actions: <ContentRowActions
        canArchive={place.publicationStatus === "published" && hasCityCapability(admin.staff, place.cityId, "publishing:publish")}
        canEdit={hasCityCapability(admin.staff, place.cityId, "places:manage")}
        entity="place"
        href={`/admin/places/${place.id}`}
        id={place.id}
        previewHref={`/admin/preview/places/${place.id}`}
        title={title}
      />,
    };
  });

  return <section>
    <AdminPageHeader
      actionHref={canCreate ? newHref : undefined}
      actionLabel="Add place"
      description={query.city ? `Places travelers can discover in ${cityName}.` : "Places across all your cities. Open a city workspace for the simplest editing flow."}
      eyebrow={query.city ? `${cityName} · City workspace` : "All cities"}
      title="Places"
    />
    <AdminNotice error={query.error} />

    {inCity.length === 0 ? (
      <div className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-border bg-white p-7">
        <MapPin aria-hidden="true" className="text-primary" size={24} />
        <h2 className="text-lg font-extrabold">No places yet</h2>
        <p className="text-sm text-text-secondary">{canCreate ? "Add the first place travelers should discover here." : "Places appear here once an editor adds them."}</p>
        {canCreate ? <Link className="button-primary inline-flex min-h-11 items-center gap-2 px-4" href={newHref}><Plus aria-hidden="true" size={16} /> Add place</Link> : null}
      </div>
    ) : (
      <>
        <ListToolbar active={filtering} city={query.city} clearHref={query.city ? `/admin/places?city=${query.city}` : "/admin/places"} query={query.q} searchLabel="Search places">
          <FilterSelect label="Category filter" name="category" options={CATEGORY_OPTIONS} value={query.category} />
          <FilterSelect label="Status filter" name="status" options={STATUS_OPTIONS} value={query.status} />
        </ListToolbar>
        <ResultCount noun="places" shown={places.length} total={inCity.length} />
        {places.length === 0
          ? <p className="mt-3 rounded-2xl border border-border bg-white p-6 text-sm text-text-secondary">No places match these filters. <Link className="font-semibold text-primary" href={query.city ? `/admin/places?city=${query.city}` : "/admin/places"}>Clear filters</Link></p>
          : <ContentList caption="Places" columns={["Category", "Languages", "Ready"]} now={now} rows={rows} />}
      </>
    )}
  </section>;
}
