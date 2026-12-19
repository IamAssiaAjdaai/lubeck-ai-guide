import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  staff: { membershipId: 1, userId: "u1", role: "admin", active: true, globalAccess: false, cityIds: [1] as number[] },
  getPartner: vi.fn(), listPartners: vi.fn(), write: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin/content/repository.server", () => ({ CmsContentNotFoundError: class extends Error {} }));
vi.mock("@/lib/admin/authorization.server", async () => {
  const { hasActiveStaffCapability, hasCityCapability } = await import("@/lib/admin/permissions");
  const context = () => ({ staff: mocks.staff, user: { id: "u1" } });
  return {
    requireAdminCapability: async (capability: never) => {
      if (!hasActiveStaffCapability(mocks.staff, capability)) throw new Error("capability");
      return context();
    },
    requireCityCapability: async (cityId: number, capability: never) => {
      if (!hasCityCapability(mocks.staff, cityId, capability)) throw new Error("scope");
      return context();
    },
  };
});
vi.mock("@/lib/partners/repository.server", () => ({
  getPartner: mocks.getPartner, listPartners: mocks.listPartners, listPartnerLogoOptions: async () => [],
  createPartner: mocks.write, updatePartner: mocks.write, submitPartner: mocks.write, returnPartnerToDraft: mocks.write,
  publishPartner: mocks.write, setPartnershipEnded: mocks.write, attachPartnerContent: mocks.write, detachPartnerContent: mocks.write,
}));

vi.mock("@/lib/partners/public.server", () => ({ loadPublicPartners: async () => new Map() }));

import * as service from "@/lib/partners/service.server";

const input = { cityId: 1, slug: "m", type: "museum", name: "M", logoMediaAssetId: null, contact: null } as const;
const manage: readonly (readonly [string, () => Promise<unknown>])[] = [
  ["create", () => service.createAuthorizedPartner(input)],
  ["update", () => service.updateAuthorizedPartner(5, input, "v")],
  ["submit", () => service.submitAuthorizedPartner(5)],
  ["end", () => service.setAuthorizedPartnershipEnded(5, true)],
  ["attach", () => service.setAuthorizedPartnerContent(5, "place", 9, true)],
];

describe("partner authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.staff = { ...mocks.staff, role: "admin", cityIds: [1] };
    mocks.getPartner.mockResolvedValue({ id: 5, cityId: 1, logoMediaAssetId: null });
  });

  it.each(manage)("lets an admin of the city %s", async (_name, run) => {
    await run();
    expect(mocks.write).toHaveBeenCalledOnce();
  });

  it.each(["content_editor", "reviewer_publisher"])("gives %s read access only", async (role) => {
    mocks.staff = { ...mocks.staff, role };
    for (const [, run] of manage) await expect(run()).rejects.toThrow();
    expect(mocks.write).not.toHaveBeenCalled();
    await expect(service.getAuthorizedPartner(5)).resolves.toMatchObject({ partner: { id: 5 } });
  });

  it("refuses partners of another city, also for an admin", async () => {
    mocks.getPartner.mockResolvedValue({ id: 5, cityId: 2, logoMediaAssetId: null });
    for (const [name, run] of manage) if (name !== "create") await expect(run()).rejects.toThrow("scope");
    await expect(service.createAuthorizedPartner({ ...input, cityId: 2 })).rejects.toThrow("scope");
    await expect(service.publishAuthorizedPartner(5, "v")).rejects.toThrow("scope");
    await expect(service.getAuthorizedPartner(5)).rejects.toThrow("scope");
    expect(mocks.write).not.toHaveBeenCalled();
    mocks.listPartners.mockResolvedValue([{ id: 5, cityId: 2 }, { id: 6, cityId: 1 }]);
    expect(await service.listAuthorizedPartners()).toEqual([{ id: 6, cityId: 1 }]);
  });

  it("publishes only for reviewers, not content editors", async () => {
    mocks.staff = { ...mocks.staff, role: "content_editor" };
    await expect(service.publishAuthorizedPartner(5, "v")).rejects.toThrow();
    mocks.staff = { ...mocks.staff, role: "reviewer_publisher" };
    await service.publishAuthorizedPartner(5, "v");
    expect(mocks.write).toHaveBeenCalledWith(5, "u1", "v");
  });
});
