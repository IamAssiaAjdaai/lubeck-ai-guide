import { Plus, Route } from "lucide-react";
import Link from "next/link";

import { AdminNotice } from "@/components/admin/AdminContentForms";
import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { ContentList, FilterSelect, ListToolbar, ResultCount, type ListRow } from "@/components/admin/AdminListUi";
import { ContentRowActions } from "@/components/admin/ContentRowActions";
import { requireStaff } from "@/lib/admin/authorization.server";
import { listAuthorizedCities, listAuthorizedTours } from "@/lib/admin/content/service.server";
import { localeProgress, matchesListQuery } from "@/lib/admin/listing";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { hasCapabilityInSomeCity, hasCityCapability } from "@/lib/admin/permissions";

const STATUS_OPTIONS = [["", "Any status"], ["draft", "Draft"], ["in_review", "Waiting for review"], ["approved", "Approved"], ["published", "Published"], ["archived", "Archived"]] as const;

export default async function ToursPage({ searchParams }: { searchParams: Promise<{ error?: string; q?: string; status?: string; city?: string }> }) {
  const query = await searchParams;
  const [authorizedTours, cities, admin] = await withAdminPageAccess(Promise.all([listAuthorizedTours(), listAuthorizedCities(), requireStaff()]));
  const inCity = authorizedTours.filter((tour) => !query.city || tour.city?.slug === query.city);
  const tours = inCity.filter((tour) =>
    matchesListQuery(query.q, [tour.slug, ...tour.localizations.map(({ title }) => title)]) &&
    (!query.status || tour.publicationStatus === query.status));
  const cityLocales = new Map(cities.map((city) => [city.id, city.localizations.length]));

  const selectedCity = query.city ? cities.find(({ slug }) => slug === query.city) : undefined;
  const cityName = selectedCity?.localizations[0]?.name ?? selectedCity?.name ?? query.city;
  const newHref = query.city ? `/admin/tours/new?city=${query.city}` : "/admin/tours/new";
  // Create actions follow the role and, inside a city workspace, that city's scope.
  const canCreate = selectedCity
    ? hasCityCapability(admin.staff, selectedCity.id, "tours:manage")
    : !query.city && hasCapabilityInSomeCity(admin.staff, "tours:manage");
  const now = new Date();

  const rows: ListRow[] = tours.map((tour) => {
    const title = tour.localizations.find(({ locale }) => locale === "en")?.title ?? tour.localizations[0]?.title ?? tour.slug;
    return {
      key: tour.id,
      href: `/admin/tours/${tour.id}`,
      title,
      subtitle: `${tour.slug}${query.city ? "" : ` · ${tour.city?.slug ?? ""}`}${tour.requiresCityPass ? " · City Pass" : ""}`,
      status: tour.publicationStatus,
      updatedAt: tour.updatedAt,
      cells: [
        String(tour.stops.length),
        tour.estimatedDurationMinutes ? `${tour.estimatedDurationMinutes} min` : "—",
        localeProgress(tour.localizations.length, cityLocales.get(tour.cityId) ?? 0),
      ],
      actions: <ContentRowActions
        canArchive={tour.publicationStatus === "published" && hasCityCapability(admin.staff, tour.cityId, "publishing:publish")}
        canEdit={hasCityCapability(admin.staff, tour.cityId, "tours:manage")}
        entity="tour"
        href={`/admin/tours/${tour.id}`}
        id={tour.id}
        title={title}
      />,
    };
  });

  return <section>
    <AdminPageHeader
      actionHref={canCreate ? newHref : undefined}
      actionLabel="Create walk"
      description={query.city ? `Curated walks for ${cityName}. Choose places, arrange the stops, then review and publish.` : "Curated walks across all your cities. Open a city workspace for the simplest workflow."}
      eyebrow={query.city ? `${cityName} · City workspace` : "All cities"}
      title="Walks"
    />
    <AdminNotice error={query.error} />

    {inCity.length === 0 ? (
      <div className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-border bg-white p-7">
        <Route aria-hidden="true" className="text-primary" size={24} />
        <h2 className="text-lg font-extrabold">No walks yet</h2>
        <p className="text-sm text-text-secondary">{canCreate ? "Create a walk from trusted places in this city." : "Walks appear here once an editor creates them."}</p>
        {canCreate ? <Link className="button-primary inline-flex min-h-11 items-center gap-2 px-4" href={newHref}><Plus aria-hidden="true" size={16} /> Create walk</Link> : null}
      </div>
    ) : (
      <>
        <ListToolbar active={Boolean(query.q || query.status)} city={query.city} clearHref={query.city ? `/admin/tours?city=${query.city}` : "/admin/tours"} query={query.q} searchLabel="Search walks">
          <FilterSelect label="Status filter" name="status" options={STATUS_OPTIONS} value={query.status} />
        </ListToolbar>
        <ResultCount noun="walks" shown={tours.length} total={inCity.length} />
        {tours.length === 0
          ? <p className="mt-3 rounded-2xl border border-border bg-white p-6 text-sm text-text-secondary">No walks match these filters. <Link className="font-semibold text-primary" href={query.city ? `/admin/tours?city=${query.city}` : "/admin/tours"}>Clear filters</Link></p>
          : <ContentList caption="Walks" columns={["Stops", "Duration", "Languages"]} now={now} rows={rows} />}
      </>
    )}
  </section>;
}
