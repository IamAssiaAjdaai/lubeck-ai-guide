import { Images, MapPin, Route, SearchX, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { AdminSearchForm } from "@/components/admin/AdminSearchForm";
import { requireStaff } from "@/lib/admin/authorization.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { normalizeSearchQuery, SEARCH_MIN_LENGTH, type SearchKind } from "@/lib/admin/search/search";
import { searchAuthorizedAdminContent } from "@/lib/admin/search/search.server";

export const metadata = { title: "Search · CITYWALK CMS" };

const kindIcon: Record<SearchKind, LucideIcon> = { place: MapPin, tour: Route, media: Images };

export default async function AdminSearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const raw = Array.isArray(q) ? q[0] : q;
  const query = normalizeSearchQuery(raw);
  const admin = await withAdminPageAccess(requireStaff());
  const found = query ? await withAdminPageAccess(searchAuthorizedAdminContent(admin.staff, query)) : null;

  return (
    <section>
      <AdminPageHeader description="Find places, walks and media in your cities." eyebrow="Search" title="Search" />
      <div className="mt-6 max-w-xl"><AdminSearchForm defaultValue={raw ?? ""} id="search-page-q" /></div>

      {!query ? (
        <p className="mt-6 text-sm text-text-secondary">Type at least {SEARCH_MIN_LENGTH} characters.</p>
      ) : found && found.results.length > 0 ? (
        <>
          <p aria-live="polite" className="mt-6 text-sm text-text-secondary">
            {found.total > found.results.length ? `Showing ${found.results.length} of ${found.total} results` : `${found.total} ${found.total === 1 ? "result" : "results"}`} for “{query}”
          </p>
          <ul className="mt-3 overflow-hidden rounded-2xl border border-border bg-white">
            {found.results.map((result) => {
              const Icon = kindIcon[result.kind];
              return (
                <li className="border-b border-border last:border-b-0" key={`${result.kind}-${result.id}`}>
                  <Link className="flex min-h-14 items-center gap-4 px-5 py-3 transition hover:bg-surface focus-visible:bg-surface" href={result.href}>
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-primary"><Icon aria-hidden="true" size={17} /></span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{result.title}</span>
                      <span className="block truncate text-sm text-text-secondary">{result.detail}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {found.total > found.results.length ? <p className="mt-3 text-sm text-text-secondary">Refine your search to see more.</p> : null}
        </>
      ) : (
        <div aria-live="polite" className="mt-6 flex flex-col items-center gap-2 rounded-2xl border border-border bg-white px-6 py-10 text-center">
          <SearchX aria-hidden="true" className="text-text-secondary" size={28} />
          <p className="font-semibold">No results for “{query}”</p>
          <p className="text-sm text-text-secondary">Only content in your cities is searched. Try a shorter word or the slug.</p>
        </div>
      )}
    </section>
  );
}
