import "server-only";

import { requireAdminCapability, requireCityCapability } from "@/lib/admin/authorization.server";
import { CmsContentNotFoundError } from "@/lib/admin/content/repository.server";
import { hasCityCapability, type AdminCapability } from "@/lib/admin/permissions";
import {
  attachPartnerContent,
  createPartner,
  detachPartnerContent,
  getPartner,
  listPartnerLogoOptions,
  listPartners,
  publishPartner,
  returnPartnerToDraft,
  setPartnershipEnded,
  submitPartner,
  updatePartner,
  type PartnerContentKind,
} from "@/lib/partners/repository.server";
import { loadPublicPartners } from "@/lib/partners/public.server";
import type { PartnerInput } from "@/lib/partners/validation";

/** Role first (so ids are not probed), then the partner's own city. */
async function authorizePartner(id: number, capability: AdminCapability) {
  await requireAdminCapability(capability);
  const partner = await getPartner(id);
  if (!partner) throw new CmsContentNotFoundError("Partner");
  const { user } = await requireCityCapability(partner.cityId, capability);
  return { partner, actorId: user.id };
}

/** For read-only partner pages, such as the report (#495). */
export async function requirePartnerView(id: number) {
  return (await authorizePartner(id, "partners:view")).partner;
}

export async function listAuthorizedPartners() {
  const { staff } = await requireAdminCapability("partners:view");
  return (await listPartners()).filter(({ cityId }) => hasCityCapability(staff, cityId, "partners:view"));
}

export async function getAuthorizedPartner(id: number) {
  const { partner } = await authorizePartner(id, "partners:view");
  const [logoOptions, live] = await Promise.all([
    listPartnerLogoOptions(partner.cityId, partner.logoMediaAssetId),
    // The real public reader, so the page never claims more than travelers get.
    loadPublicPartners(partner.cityId, [id]),
  ]);
  return { partner, logoOptions, live: live.get(id) };
}

export async function createAuthorizedPartner(input: PartnerInput) {
  const { user } = await requireCityCapability(input.cityId, "partners:manage");
  return createPartner(input, user.id);
}

export async function updateAuthorizedPartner(id: number, input: PartnerInput, expectedUpdatedAt: string) {
  const { actorId } = await authorizePartner(id, "partners:manage");
  return updatePartner(id, input, actorId, expectedUpdatedAt);
}

export async function submitAuthorizedPartner(id: number) {
  const { actorId } = await authorizePartner(id, "partners:manage");
  return submitPartner(id, actorId);
}

export async function returnAuthorizedPartnerToDraft(id: number) {
  const { actorId } = await authorizePartner(id, "publishing:review");
  return returnPartnerToDraft(id, actorId);
}

export async function publishAuthorizedPartner(id: number, expectedUpdatedAt: string) {
  await authorizePartner(id, "publishing:review");
  const { actorId } = await authorizePartner(id, "publishing:publish");
  return publishPartner(id, actorId, expectedUpdatedAt);
}

export async function setAuthorizedPartnershipEnded(id: number, ended: boolean) {
  const { actorId } = await authorizePartner(id, "partners:manage");
  return setPartnershipEnded(id, ended, actorId);
}

export async function setAuthorizedPartnerContent(id: number, kind: PartnerContentKind, contentId: number, attached: boolean) {
  const { actorId } = await authorizePartner(id, "partners:manage");
  return (attached ? attachPartnerContent : detachPartnerContent)(id, kind, contentId, actorId);
}
