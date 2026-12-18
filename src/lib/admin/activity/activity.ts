/**
 * Recent content activity for the Admin dashboard. Pure: scope filtering,
 * actor-name redaction and labels. Never exposes emails, ids or roles.
 */
export type ActivityEntity = "city" | "place" | "tour" | "partner";
export type RawActivityEvent = Readonly<{
  id: number;
  entityType: ActivityEntity;
  entityId: number;
  cityId: number;
  slug: string;
  action: string;
  actorUserId: string;
  createdAt: Date;
}>;
export type ActorInfo = Readonly<{ name: string; global: boolean; cityIds: readonly number[] }>;
export type Viewer = Readonly<{ userId: string; seesAllActors: boolean; canView: (entity: ActivityEntity, cityId: number) => boolean }>;

export type ActivityItem = Readonly<{
  id: number;
  actor: string;
  verb: string;
  subject: string;
  /** Words after the subject, e.g. "for review"; empty when none. */
  suffix: string;
  cityName: string;
  href: string;
  createdAt: Date;
}>;

export const ACTIVITY_LIMIT = 10;
export const ANONYMOUS_ACTOR = "A staff member";

const VERBS: Record<string, string | readonly [string, string]> = {
  submitted_for_review: ["submitted", "for review"],
  returned_to_draft: "returned to draft",
  approved: "approved",
  published: "published",
  archived: "archived",
  published_revision_withdrawn: "withdrew the live version of",
  partnership_ended: "ended the partnership with",
  partnership_resumed: "resumed the partnership with",
};
const NOUN: Record<ActivityEntity, string> = { city: "city", place: "place", tour: "walk", partner: "partner" };
const HREF: Record<ActivityEntity, string> = { city: "/admin/cities", place: "/admin/places", tour: "/admin/tours", partner: "/admin/partners" };

export function actorLabel(viewer: Viewer, actorUserId: string, eventCityId: number, actor: ActorInfo | undefined): string {
  if (!actor) return ANONYMOUS_ACTOR;
  if (actorUserId === viewer.userId) return "You";
  if (viewer.seesAllActors) return actor.name;
  return actor.global || actor.cityIds.includes(eventCityId) ? actor.name : ANONYMOUS_ACTOR;
}

export function buildActivityFeed(
  events: readonly RawActivityEvent[],
  viewer: Viewer,
  actors: ReadonlyMap<string, ActorInfo>,
  cityNames: ReadonlyMap<number, string>,
  limit = ACTIVITY_LIMIT,
): readonly ActivityItem[] {
  return [...events]
    .filter((event) => cityNames.has(event.cityId) && viewer.canView(event.entityType, event.cityId))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id)
    .slice(0, limit)
    .map((event) => {
      const known = VERBS[event.action] ?? "updated";
      const [verb, suffix] = typeof known === "string" ? [known, ""] : known;
      return {
      id: event.id,
      actor: actorLabel(viewer, event.actorUserId, event.cityId, actors.get(event.actorUserId)),
      verb: `${verb} the ${NOUN[event.entityType]}`,
      subject: event.slug,
      suffix,
      cityName: cityNames.get(event.cityId)!,
      href: `${HREF[event.entityType]}/${event.entityId}`,
      createdAt: event.createdAt,
      };
    });
}

/** Compact relative time, e.g. "just now", "12 min ago", "3 h ago", "2 days ago", else a date. */
export function relativeTime(date: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return days === 1 ? "yesterday" : `${days} days ago`;
  return date.toISOString().slice(0, 10);
}
