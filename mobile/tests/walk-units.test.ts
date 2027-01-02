import { expect, it } from "vitest";

import { formatKilometers, formatWalkDistance } from "../src/lib/units";

it("writes metric distances itself, so the phone cannot turn them into miles", () => {
  expect(formatKilometers(2689, "en-US")).toBe("2.7 km");
  expect(formatKilometers(2689, "de")).toBe("2,7 km");
  expect(formatWalkDistance(420, "en-US")).toBe("420 m");
  expect(formatWalkDistance(1200, "ar")).toContain("كم");
});
