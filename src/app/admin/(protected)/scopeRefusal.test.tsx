import { afterEach, describe, expect, it, vi } from "vitest";

// A city-scoped staff member (for example a content editor limited to Lübeck)
// opening a record in another city is refused server-side with a 403. The
// detail pages must turn that refusal into the "not allowed" page instead of
// letting it escape as a 500 "temporarily unavailable" render failure.

const mocks = vi.hoisted(() => ({
  getAuthorizedPlace: vi.fn(),
  getAuthorizedTour: vi.fn(),
  getAuthorizedCity: vi.fn(),
  getAuthorizedMediaAsset: vi.fn(),
  getAuthorizedPartner: vi.fn(),
  getAuthorizedPlacePreviewMedia: vi.fn(),
  getMarketingCampaign: vi.fn(),
  getMarketingPage: vi.fn(),
  getMarketingContentItem: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }));
vi.mock("next/navigation", () => ({
  redirect: (href: string) => {
    throw new Error(`redirect:${href}`);
  },
  notFound: () => {
    throw new Error("notFound");
  },
}));
vi.mock("@/app/admin/(protected)/content-actions", () => ({}));
vi.mock("@/app/admin/(protected)/content-qa-actions", () => ({}));
vi.mock("@/app/admin/(protected)/media-actions", () => ({}));
vi.mock("@/app/admin/(protected)/marketing/actions", () => ({}));
vi.mock("@/app/admin/(protected)/marketing/qa-actions", () => ({}));
vi.mock("@/lib/admin/content/service.server", () => ({
  getAuthorizedPlace: mocks.getAuthorizedPlace,
  getAuthorizedTour: mocks.getAuthorizedTour,
  getAuthorizedCity: mocks.getAuthorizedCity,
  listAuthorizedCities: vi.fn(async () => []),
  listAuthorizedPlaces: vi.fn(async () => []),
  listAuthorizedTours: vi.fn(async () => []),
  listAuthorizedTags: vi.fn(async () => []),
}));
vi.mock("@/app/admin/(protected)/partners/actions", () => ({}));
vi.mock("@/lib/partners/service.server", () => ({ getAuthorizedPartner: mocks.getAuthorizedPartner }));
vi.mock("@/lib/media/service.server", () => ({
  getAuthorizedMediaAsset: mocks.getAuthorizedMediaAsset,
  getAuthorizedPlacePreviewMedia: mocks.getAuthorizedPlacePreviewMedia,
  listAuthorizedMediaAssets: vi.fn(async () => []),
  listAuthorizedEntityMedia: vi.fn(async () => []),
}));
vi.mock("@/lib/admin/marketing/service.server", () => ({
  MarketingNotFoundError: class MarketingNotFoundError extends Error {},
  getMarketingCampaign: mocks.getMarketingCampaign,
  getMarketingPage: mocks.getMarketingPage,
  getMarketingContentItem: mocks.getMarketingContentItem,
  getMarketingEditorOptions: vi.fn(async () => ({ cities: [], campaigns: [], canManage: false })),
}));
vi.mock("@/lib/admin/marketing/workflow.server", () => ({
  getMarketingWorkflowAccess: vi.fn(async () => ({})),
  getMarketingSocialTrackingPreview: vi.fn(async () => null),
}));
vi.mock("@/lib/admin/marketing/qaEvidence.server", () => ({
  listMarketingVerifiedPlaces: vi.fn(async () => []),
}));
vi.mock("@/lib/admin/authorization.server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin/authorization.server")>()),
  requireStaff: vi.fn(async () => ({
    user: { id: "editor-1", email: "editor@example.com", name: "Editor" },
    staff: {
      membershipId: 1,
      userId: "editor-1",
      role: "content_editor",
      active: true,
      globalAccess: false,
      cityIds: [1],
    },
  })),
}));

import { AdminAuthorizationError } from "@/lib/admin/authorization.server";

type DetailPage = (props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string>>;
}) => Promise<unknown>;

const detailPages: ReadonlyArray<
  readonly [string, keyof typeof mocks, () => Promise<{ default: unknown }>]
> = [
  ["/admin/places/26", "getAuthorizedPlace", () => import("./places/[id]/page")],
  ["/admin/tours/26", "getAuthorizedTour", () => import("./tours/[id]/page")],
  ["/admin/cities/26", "getAuthorizedCity", () => import("./cities/[id]/page")],
  ["/admin/media/26", "getAuthorizedMediaAsset", () => import("./media/[id]/page")],
  ["/admin/partners/26", "getAuthorizedPartner", () => import("./partners/[id]/page")],
  ["/admin/preview/places/26", "getAuthorizedPlace", () => import("./preview/places/[id]/page")],
  ["/admin/marketing/campaigns/26", "getMarketingCampaign", () => import("./marketing/campaigns/[id]/page")],
  ["/admin/marketing/pages/26", "getMarketingPage", () => import("./marketing/pages/[id]/page")],
  ["/admin/marketing/social/26", "getMarketingContentItem", () => import("./marketing/social/[id]/page")],
];

function renderPage(load: () => Promise<{ default: unknown }>) {
  return load().then(({ default: Page }) =>
    (Page as DetailPage)({
      params: Promise.resolve({ id: "26" }),
      searchParams: Promise.resolve({}),
    }),
  );
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("admin detail pages refuse out-of-scope records with the not-allowed page", () => {
  it.each(detailPages)("%s redirects a city-scope refusal to /admin/unauthorized?reason=scope", async (_route, loader, load) => {
    mocks[loader].mockRejectedValue(new AdminAuthorizationError(403, "FORBIDDEN", "scope"));
    await expect(renderPage(load)).rejects.toThrow("redirect:/admin/unauthorized?reason=scope");
  });

  it.each(detailPages)("%s redirects a role refusal to /admin/unauthorized?reason=capability", async (_route, loader, load) => {
    mocks[loader].mockRejectedValue(new AdminAuthorizationError(403, "FORBIDDEN", "capability"));
    await expect(renderPage(load)).rejects.toThrow("redirect:/admin/unauthorized?reason=capability");
  });

  it.each(detailPages)("%s redirects an expired session to login", async (_route, loader, load) => {
    mocks[loader].mockRejectedValue(new AdminAuthorizationError(401, "UNAUTHENTICATED"));
    await expect(renderPage(load)).rejects.toThrow("redirect:/admin/login");
  });

  it.each(detailPages)("%s still fails loudly on a non-authorization error", async (_route, loader, load) => {
    mocks[loader].mockRejectedValue(new Error("database unavailable"));
    await expect(renderPage(load)).rejects.toThrow("database unavailable");
  });
});
