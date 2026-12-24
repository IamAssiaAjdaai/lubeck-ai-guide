import { describe, expect, it } from "vitest";

import { ANONYMOUS_ACTOR, actorLabel, buildActivityFeed, relativeTime, type RawActivityEvent, type Viewer } from "@/lib/admin/activity/activity";

const at = (minutesAgo: number) => new Date(Date.UTC(2026, 11, 13, 12, 0) - minutesAgo * 60_000);
const event = (id: number, patch: Partial<RawActivityEvent> = {}): RawActivityEvent => ({
  id, entityType: "place", entityId: id, cityId: 1, slug: `place-${id}`, action: "published", actorUserId: "u-editor", createdAt: at(id), ...patch,
});
const editorViewer: Viewer = { userId: "u-me", seesAllActors: false, canView: (_entity, cityId) => cityId === 1 };
const actors = new Map([
  ["u-editor", { name: "Local Editor", global: false, cityIds: [1] }],
  ["u-other-city", { name: "Hamburg Editor", global: false, cityIds: [2] }],
  ["u-super", { name: "Local Admin", global: true, cityIds: [] }],
]);
const cityNames = new Map([[1, "Lübeck"]]);

describe("actorLabel", () => {
  it("shows names of staff who share the event's city, and of global staff", () => {
    expect(actorLabel(editorViewer, "u-editor", 1, actors.get("u-editor"))).toBe("Local Editor");
    expect(actorLabel(editorViewer, "u-super", 1, actors.get("u-super"))).toBe("Local Admin");
  });
  it("redacts staff without access to the event's city, and removed staff", () => {
    expect(actorLabel(editorViewer, "u-other-city", 1, actors.get("u-other-city"))).toBe(ANONYMOUS_ACTOR);
    expect(actorLabel(editorViewer, "u-gone", 1, undefined)).toBe(ANONYMOUS_ACTOR);
  });
  it("says You for the viewer's own actions and lets global viewers see every name", () => {
    expect(actorLabel(editorViewer, "u-me", 1, { name: "Me", global: false, cityIds: [1] })).toBe("You");
    expect(actorLabel({ ...editorViewer, seesAllActors: true }, "u-other-city", 1, actors.get("u-other-city"))).toBe("Hamburg Editor");
  });
});

describe("buildActivityFeed", () => {
  it("keeps only events in scope the viewer can view, newest first, capped", () => {
    const events = [
      ...Array.from({ length: 12 }, (_, i) => event(i + 1)),
      event(50, { cityId: 2 }),
      event(51, { entityType: "tour", cityId: 3 }),
    ];
    const feed = buildActivityFeed(events, editorViewer, actors, cityNames);
    expect(feed).toHaveLength(10);
    expect(feed[0]).toMatchObject({ id: 1, actor: "Local Editor", verb: "published the place", subject: "place-1", cityName: "Lübeck", href: "/admin/places/1" });
    expect(feed.map(({ id }) => id)).not.toContain(50);
  });
  it("puts 'for review' after the subject", () => {
    const [item] = buildActivityFeed([event(1, { action: "submitted_for_review" })], editorViewer, actors, cityNames);
    expect([item?.verb, item?.subject, item?.suffix]).toEqual(["submitted the place", "place-1", "for review"]);
  });
  it("drops entity types the viewer cannot view in that city", () => {
    const viewer: Viewer = { ...editorViewer, canView: (entity) => entity !== "tour" };
    expect(buildActivityFeed([event(1, { entityType: "tour" })], viewer, actors, cityNames)).toEqual([]);
  });
  it("labels walks and unknown actions safely", () => {
    const [item] = buildActivityFeed([event(1, { entityType: "tour", action: "something_new" })], editorViewer, actors, cityNames);
    expect(item?.verb).toBe("updated the walk");
    expect(item?.href).toBe("/admin/tours/1");
  });
  it("never carries ids, emails or roles of the actor", () => {
    const [item] = buildActivityFeed([event(1)], editorViewer, actors, cityNames);
    expect(Object.keys(item!).sort()).toEqual(["actor", "cityName", "createdAt", "href", "id", "subject", "suffix", "verb"]);
    expect(JSON.stringify(item)).not.toContain("u-editor");
  });
});

describe("relativeTime", () => {
  const now = at(0);
  it.each([[0, "just now"], [12, "12 min ago"], [180, "3 h ago"], [1500, "yesterday"], [4 * 1440, "4 days ago"], [10 * 1440, "2026-12-03"]])(
    "%i minutes ago → %s", (minutes, expected) => expect(relativeTime(at(minutes), now)).toBe(expected));
});
