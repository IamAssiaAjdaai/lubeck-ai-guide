import { Plus, MessageSquarePlus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { HelpPanel } from "@/components/admin/HelpPanel";
import { AttentionList, CityCard, NewCityCard, RecentActivity, StatCard } from "@/components/admin/AdminDashboardUi";
import { getAuthorizedRecentActivity } from "@/lib/admin/activity/activity.server";
import { getAdminAccessOutcome } from "@/lib/admin/authorization.server";
import { getAuthorizedDashboardOverview } from "@/lib/admin/dashboard/overview.server";
import { canCreateCity, hasActiveStaffCapability } from "@/lib/admin/permissions";

export const metadata = { title: "CITYWALK CMS" };

export default async function AdminDashboardPage() {
  const access = await getAdminAccessOutcome();
  if (access.kind === "unauthenticated") redirect("/admin/login");
  if (access.kind === "forbidden") redirect("/admin/unauthorized");

  const { staff, user } = access.context;
  const overview = await getAuthorizedDashboardOverview(staff);
  // Activity is context, not core: a failing query must never break the dashboard.
  const activity = await getAuthorizedRecentActivity(staff, new Map(overview.cities.map(({ id, name }) => [id, name])))
    .catch(() => []);
  const now = new Date();
  const canCreate = canCreateCity(staff);
  const canReview = hasActiveStaffCapability(staff, "publishing:review");
  const firstName = user.name.trim().split(/\s+/)[0] || "there";

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Welcome back, {firstName}</h1>
          <p className="mt-2 text-sm text-text-secondary sm:text-base">Here is what needs attention across your cities.</p>
        </div>
        <Link className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:bg-[#06509C]" href={canCreate ? "/admin/cities/new" : "/admin/cities/request"}>
          {canCreate ? <Plus aria-hidden="true" size={18} /> : <MessageSquarePlus aria-hidden="true" size={18} />}
          {canCreate ? "Add city" : "Request a city"}
        </Link>
      </header>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] gap-4">
        <StatCard hint={`${overview.totals.publishedPlaces} published`} label="Places" value={overview.totals.places} />
        <StatCard hint={overview.totals.draftTours ? `${overview.totals.draftTours} draft` : undefined} label="Walks" value={overview.totals.tours} />
        <StatCard hint={overview.cities.length === 1 ? "in 1 city" : `across ${overview.cities.length} cities`} label="Languages" value={overview.totals.languages} />
        <StatCard
          hint={canReview ? "Open Publishing" : undefined}
          href={canReview ? "/admin/publishing" : undefined}
          label="Waiting for review"
          tone={overview.totals.inReview ? "warning" : "default"}
          value={overview.totals.inReview}
        />
      </div>

      {/* Open by default while the workspace is still empty, so new staff see it first. */}
      <HelpPanel defaultOpen={overview.totals.places === 0} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
        <AttentionList items={overview.attention} total={overview.attentionTotal} />
        <div className="flex flex-col gap-6">
          {overview.cities.slice(0, 2).map((city) => <CityCard city={city} key={city.id} />)}
          {overview.cities.length === 0 ? <NewCityCard canCreate={canCreate} /> : null}
          <RecentActivity items={activity} now={now} />
          {overview.cities.length > 2 ? (
            <Link className="text-sm font-semibold text-primary hover:underline" href="/admin/cities">See all {overview.cities.length} cities →</Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
