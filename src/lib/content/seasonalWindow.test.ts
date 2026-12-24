import { describe, expect, it } from "vitest";
import { nextSeasonOpening, parseSeasonalWindow, resolvePlaceOpening, seasonalStatus } from "../../../packages/traveler-core/src/seasonalWindow";

import { isEligibleTourPlace } from "@citywalk/traveler-core";

const market = {
  startDate: "2026-11-23",
  endDate: "2026-12-30",
  weeklyHours: { mon: "11:00-21:00", wed: "11:00-21:00", thu: "11:00-21:00", sat: "11:00-22:00" },
  closedDates: ["2026-12-24", "2026-12-25"],
  dateHours: { "2026-12-26": "13:00-20:00", "2026-12-30": "11:00-18:00" },
};

describe("destination-local seasonal hours", () => {
  it.each([
    ["2026-11-22T22:59:00Z", "upcoming"],
    ["2026-11-22T23:00:00Z", "closed"],
    ["2026-12-02T09:59:00Z", "closed"],
    ["2026-12-02T10:00:00Z", "open"],
    ["2026-12-02T20:00:00Z", "closed"],
    ["2026-12-24T11:00:00Z", "closed"],
    ["2026-12-26T11:59:00Z", "closed"],
    ["2026-12-26T12:00:00Z", "open"],
    ["2026-12-30T16:59:00Z", "open"],
    ["2026-12-30T17:00:00Z", "closed"],
    ["2026-12-30T23:00:00Z", "expired"],
  ])("%s is %s in Lübeck", (time, expected) => {
    expect(seasonalStatus(market, "Europe/Berlin", new Date(time))).toBe(expected);
  });

  it("uses the summer clock without relying on the device zone", () => {
    const festival = { startDate: "2026-06-01", endDate: "2026-06-03", weeklyHours: { mon: "11:00-18:00" } };
    expect(seasonalStatus(festival, "Europe/Berlin", new Date("2026-06-01T09:00:00Z"))).toBe("open");
    expect(seasonalStatus(festival, "America/New_York", new Date("2026-06-01T09:00:00Z"))).toBe("closed");
  });

  it("shows the next confirmed opening, honoring closures and special hours", () => {
    expect(nextSeasonOpening(market, "Europe/Berlin", new Date("2026-12-24T11:00:00Z")))
      .toEqual({ date: "2026-12-26", time: "13:00" });
    expect(nextSeasonOpening(market, "Europe/Berlin", new Date("2026-12-26T12:00:00Z"))).toBeUndefined();
    expect(nextSeasonOpening(market, "Europe/Berlin", new Date("2026-12-30T17:00:00Z"))).toBeUndefined();
    expect(nextSeasonOpening(market, "Invalid", new Date())).toBeUndefined();
  });

  it("rejects malformed, reversed and out-of-season hours", () => {
    expect(parseSeasonalWindow({ ...market, weeklyHours: { mon: "22:00-11:00" } })).toBeUndefined();
    expect(parseSeasonalWindow({ ...market, dateHours: { "2027-01-01": "11:00-19:00" } })).toBeUndefined();
    expect(seasonalStatus(market, "Invalid", new Date())).toBe("unavailable");
  });
});

it("keeps permanent renovation stops visible while excluding unavailable interiors", () => {
  const timezone = "Europe/Berlin";
  const places = [
    { slug: "buddenbrookhaus", category: "see", coordinates: { lat: 53.8683, lng: 10.6858 }, status: "renovation", durationMinutes: 10 },
    { slug: "willy-brandt-haus", category: "see", coordinates: { lat: 53.8697, lng: 10.6895 }, status: "renovation", durationMinutes: 60, season: {
      startDate: "2026-12-02", endDate: "2026-12-18",
      weeklyHours: { tue: "11:00-18:00", fri: "11:00-18:00" },
      dateHours: { "2026-12-15": "11:00-17:00" },
    } },
  ] as const;
  const at = (utc: string) => places.map(place => resolvePlaceOpening(place, timezone, new Date(utc)));
  expect(at("2026-12-15T15:59:00Z").map(place => place.status)).toEqual(["renovation", "open"]);
  expect(at("2026-12-15T16:00:00Z").map(place => place.status)).toEqual(["renovation", "renovation"]);
  expect(at("2026-12-18T16:59:00Z").map(place => place.status)).toEqual(["renovation", "open"]);
  expect(at("2026-12-18T23:00:00Z").map(place => place.status)).toEqual(["renovation", "renovation"]);
  expect(at("2026-12-18T16:59:00Z").filter(isEligibleTourPlace).map(place => place.slug)).toEqual(["willy-brandt-haus"]);
  expect(at("2026-12-18T23:00:00Z").filter(isEligibleTourPlace)).toEqual([]);
  expect(at("2027-10-10T12:00:00Z").map(place => place.status)).toEqual(["renovation", "renovation"]);
});
