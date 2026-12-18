import { CmsValidationError, validateSlug } from "@/lib/admin/content/validation";
import { PracticalInfoError, validatePracticalInfo } from "@/lib/content/practicalInfo";
import { PARTNER_TYPES, type PartnerContact, type PartnerType } from "@/lib/partners/types";

export type PartnerInput = Readonly<{
  cityId: number;
  slug: string;
  type: PartnerType;
  name: string;
  logoMediaAssetId: number | null;
  contact: PartnerContact | null;
}>;

function positiveId(value: unknown, field: string): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new CmsValidationError([`${field} is invalid.`]);
  return id;
}

/** Validates the raw partner form on the server. Unknown keys are ignored. */
export function validatePartnerInput(value: Readonly<Record<string, unknown>>): PartnerInput {
  const type = PARTNER_TYPES.find((candidate) => candidate === value.type);
  if (!type) throw new CmsValidationError(["type must be museum, hotel or attraction."]);
  const name = typeof value.name === "string" ? value.name.trim() : "";
  if (!name || name.length > 120) throw new CmsValidationError(["name is required and must be at most 120 characters."]);
  const { address, phone, website, openingHours, openingHoursNote } = value;
  let contact: PartnerContact | null;
  try {
    contact = validatePracticalInfo({ address, phone, website, openingHours, openingHoursNote }) ?? null;
  } catch (error) {
    if (error instanceof PracticalInfoError) throw new CmsValidationError([error.message]);
    throw error;
  }
  return {
    cityId: positiveId(value.cityId, "cityId"),
    slug: validateSlug(value.slug),
    type,
    name,
    logoMediaAssetId: value.logoMediaAssetId ? positiveId(value.logoMediaAssetId, "logoMediaAssetId") : null,
    contact,
  };
}

export function partnerInputFromFormData(formData: FormData): PartnerInput {
  return validatePartnerInput(Object.fromEntries(
    ["cityId", "slug", "type", "name", "logoMediaAssetId", "address", "phone", "website", "openingHours", "openingHoursNote"]
      .map((key) => [key, formData.get(key)]),
  ));
}
