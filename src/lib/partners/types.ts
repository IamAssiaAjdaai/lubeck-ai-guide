import type { PartnerContact, PartnerType } from "../../../packages/traveler-core/src/partner";

export {
  PARTNER_TYPES,
  type PartnerContact,
  type PartnerType,
  type PublicPartner,
  type PublicPartnerLogo,
} from "../../../packages/traveler-core/src/partner";

/** What travelers may see. Written only when CITYWALK approves the draft. */
export type PartnerPublishedProfile = Readonly<{
  type: PartnerType;
  name: string;
  logoMediaAssetId?: number;
  contact?: PartnerContact;
}>;
