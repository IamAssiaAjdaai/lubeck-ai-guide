import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/db/client", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/auth/lifecycle/email.server", () => ({ sendCityRequestEmail: vi.fn() }));

import { CityRequestError, parseCityRequest, requestCity } from "./cityRequest.server";

describe("city requests (#512)", () => {
  it("accepts a city name, optional country and note", () => {
    expect(parseCityRequest({ cityName: "  Rostock ", country: "Germany", note: "Hanseatic\r\nwalks" }))
      .toEqual({ cityName: "Rostock", country: "Germany", note: "Hanseatic\nwalks" });
  });

  it("keeps the city name on one line so it cannot shape the email", () => {
    expect(parseCityRequest({ cityName: "Kiel\nBcc: x@example.test" }).cityName).toBe("Kiel Bcc: x@example.test");
  });

  it.each([
    [{ cityName: "K" }],
    [{ cityName: "x".repeat(81) }],
    [{ cityName: "Kiel", note: "n".repeat(1001) }],
    [{}],
  ])("rejects invalid input %#", (form) => {
    expect(() => parseCityRequest(form)).toThrow(CityRequestError);
  });

  it("refuses staff who can create cities themselves", async () => {
    const actor = { user: { id: "u", email: "a@example.test", name: "A" }, staff: { userId: "u", role: "super_admin", active: true, globalAccess: true, cityIds: [] } };
    await expect(requestCity(actor as never, { cityName: "Kiel", country: "", note: "" }))
      .rejects.toMatchObject({ code: "NOT_NEEDED" });
  });
});
