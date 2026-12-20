import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  redirect: (href: string) => {
    throw new Error(`redirect:${href}`);
  },
}));

import { AdminAuthorizationError } from "@/lib/admin/authorization.server";
import {
  adminAuthorizationRedirectPath,
  withAdminPageAccess,
  withPartnerPageAccess,
} from "@/lib/admin/pageAuthorization.server";

describe("admin page authorization redirects", () => {
  it.each([
    [new AdminAuthorizationError(401, "UNAUTHENTICATED"), "/admin/login"],
    [
      new AdminAuthorizationError(403, "FORBIDDEN", "scope"),
      "/admin/unauthorized?reason=scope",
    ],
    [
      new AdminAuthorizationError(403, "FORBIDDEN", "capability"),
      "/admin/unauthorized?reason=capability",
    ],
    [
      new AdminAuthorizationError(403, "FORBIDDEN", "membership"),
      "/admin/unauthorized",
    ],
    [
      new AdminAuthorizationError(403, "FORBIDDEN"),
      "/admin/unauthorized?reason=capability",
    ],
  ])("maps %o to %s", (error, href) => {
    expect(adminAuthorizationRedirectPath(error)).toBe(href);
  });

  it("returns loaded data unchanged when access is granted", async () => {
    await expect(withAdminPageAccess(Promise.resolve({ id: 7 }))).resolves.toEqual({ id: 7 });
  });

  it("redirects a city-scope refusal to the scope page instead of failing the render", async () => {
    await expect(
      withAdminPageAccess(Promise.reject(new AdminAuthorizationError(403, "FORBIDDEN", "scope"))),
    ).rejects.toThrow("redirect:/admin/unauthorized?reason=scope");
  });

  it("redirects an expired session to login", async () => {
    await expect(
      withAdminPageAccess(Promise.reject(new AdminAuthorizationError(401, "UNAUTHENTICATED"))),
    ).rejects.toThrow("redirect:/admin/login");
  });

  it("propagates non-authorization failures", async () => {
    await expect(
      withAdminPageAccess(Promise.reject(new Error("database unavailable"))),
    ).rejects.toThrow("database unavailable");
  });
});

describe("partner page authorization redirects", () => {
  it.each([
    [new AdminAuthorizationError(401, "UNAUTHENTICATED"), "/partner/login"],
    [new AdminAuthorizationError(403, "FORBIDDEN", "membership"), "/partner/login"],
    [new AdminAuthorizationError(403, "FORBIDDEN", "capability"), "/partner"],
  ])("maps %o to %s", async (error, href) => {
    await expect(withPartnerPageAccess(Promise.reject(error))).rejects.toThrow(new Error(`redirect:${href}`));
  });

  it("propagates non-authorization failures", async () => {
    await expect(withPartnerPageAccess(Promise.reject(new Error("database unavailable")))).rejects.toThrow("database unavailable");
  });
});
