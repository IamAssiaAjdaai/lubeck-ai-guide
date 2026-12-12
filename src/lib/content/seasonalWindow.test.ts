import { describe, expect, it, vi } from "vitest";
import { isActiveSeason, localSeasonDate, parseSeasonalWindow } from "../../../packages/traveler-core/src/seasonalWindow";

vi.mock("server-only", () => ({}));

import { filterSeasonalSnapshot, getPublicCitySnapshot, toLocalizedPublicPlaceResponse } from "./publicRepository.server";

describe("seasonal discovery", () => {
  const window = { startDate: "2026-11-23", endDate: "2026-12-30", closedDates: ["2026-12-24", "2026-12-25"] };

  it("uses the destination calendar at start, end and holiday closures", () => {
    const isActive = (utc: string) => isActiveSeason(window, localSeasonDate("Europe/Berlin", new Date(utc)));
    expect(isActive("2026-11-22T22:59:59Z")).toBe(false);
    expect(isActive("2026-11-22T23:00:00Z")).toBe(true);
    expect(isActive("2026-12-23T23:00:00Z")).toBe(false);
    expect(isActive("2026-12-25T23:00:00Z")).toBe(true);
    expect(isActive("2026-12-30T22:59:59Z")).toBe(true);
    expect(isActive("2026-12-30T23:00:00Z")).toBe(false);
  });

  it("fails closed for missing, impossible or reversed dates and invalid timezones", () => {
    expect(parseSeasonalWindow({ ...window, endDate: "2026-02-31" })).toBeUndefined();
    expect(parseSeasonalWindow({ ...window, endDate: "2026-11-22" })).toBeUndefined();
    expect(parseSeasonalWindow({ ...window, closedDates: ["2027-01-01"] })).toBeUndefined();
    expect(isActiveSeason(undefined, "2026-12-02")).toBe(false);
    expect(isActiveSeason(window, localSeasonDate("Europe/Invalid", new Date()))).toBe(false);
  });

  it("hides expired details and dependent tours without changing the catalog", async () => {
    const base = await getPublicCitySnapshot("lubeck", "code");
    const place = { ...base.places[0], slug: "winter-event", status: "seasonal" as const, season: window };
    const tour = { ...base.tours[0], slug: "winter-walk", stops: [{ placeSlug: place.slug, position: 0 }] };
    const snapshot = { ...base, places: [...base.places, place], tours: [...base.tours, tour] };
    const active = filterSeasonalSnapshot(snapshot, new Date("2026-12-02T12:00:00Z"));
    expect(toLocalizedPublicPlaceResponse(active, place.slug, "en").place.season).toEqual(window);
    expect(active.tours).toHaveLength(base.tours.length + 1);
    const expired = filterSeasonalSnapshot(snapshot, new Date("2026-12-31T12:00:00Z"));
    expect(expired.places).toEqual(base.places);
    expect(expired.tours).toEqual(base.tours);
    expect(() => toLocalizedPublicPlaceResponse(expired, place.slug, "en")).toThrow();
    expect(snapshot.places).toHaveLength(base.places.length + 1);
  });
});
