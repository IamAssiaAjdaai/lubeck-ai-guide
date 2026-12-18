export const CITYWALK_SUPPORT_EMAIL = "support@getcitywalk.com" as const;
export const LEGAL_LAST_UPDATED = "18 December 2026" as const;
export const LEGAL_LAST_UPDATED_DE = "18. Dezember 2026" as const;

export type LegalEntityType = "individual" | "company";

export type LegalOperator = Readonly<{
  entityType?: LegalEntityType;
  name?: string;
  streetAddress?: string;
  postalCity?: string;
  country?: string;
  representative?: string;
  registerName?: string;
  registerNumber?: string;
  vatId?: string;
  phone?: string;
  supportEmail: typeof CITYWALK_SUPPORT_EMAIL;
  isConfigured: boolean;
  publicationApproved: boolean;
  missingRequiredFields: readonly string[];
}>;

type LegalEnvironment = Readonly<Record<string, string | undefined>>;

function clean(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

// International format so the tel: link works from abroad: "+", then 7–15 digits,
// optionally grouped with spaces, hyphens, slashes or one pair of parentheses.
const PHONE_PATTERN = /^\+[0-9][0-9 ()/-]*[0-9]$/;

export function isValidLegalPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return PHONE_PATTERN.test(value) && digits.length >= 7 && digits.length <= 15;
}

export function legalPhoneHref(phone: string): string {
  return `tel:+${phone.replace(/\D/g, "")}`;
}

function requiredOperatorValue(value: string | undefined): string | undefined {
  const cleaned = clean(value);
  return cleaned && !/^\[.*\]$/u.test(cleaned) ? cleaned : undefined;
}

function entityType(value: string | undefined): LegalEntityType | undefined {
  const normalized = clean(value)?.toLowerCase();
  if (normalized === "individual" || normalized === "company") return normalized;
  return undefined;
}

export function getLegalOperator(
  environment: LegalEnvironment = process.env,
): LegalOperator {
  const type = entityType(environment.CITYWALK_LEGAL_ENTITY_TYPE);
  const name = requiredOperatorValue(environment.CITYWALK_LEGAL_OPERATOR_NAME);
  const streetAddress = requiredOperatorValue(environment.CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS);
  const postalCity = requiredOperatorValue(environment.CITYWALK_LEGAL_OPERATOR_POSTAL_CITY);
  const country = requiredOperatorValue(environment.CITYWALK_LEGAL_OPERATOR_COUNTRY);
  const representative = clean(environment.CITYWALK_LEGAL_REPRESENTATIVE);
  const registerName = clean(environment.CITYWALK_LEGAL_REGISTER_NAME);
  const registerNumber = clean(environment.CITYWALK_LEGAL_REGISTER_NUMBER);
  const phone = clean(environment.CITYWALK_LEGAL_PHONE);

  const missingRequiredFields = [
    !type ? "operator type" : undefined,
    !name ? "operator name" : undefined,
    !streetAddress ? "street address" : undefined,
    !postalCity ? "postal code and city" : undefined,
    !country ? "country" : undefined,
    type === "company" && !representative ? "legal representative" : undefined,
    registerName && !registerNumber ? "registration number" : undefined,
    registerNumber && !registerName ? "register name" : undefined,
    phone && !isValidLegalPhone(phone) ? "valid phone number (international format, e.g. +49 451 1234567)" : undefined,
  ].filter((value): value is string => Boolean(value));

  return Object.freeze({
    ...(type ? { entityType: type } : {}),
    ...(name ? { name } : {}),
    ...(streetAddress ? { streetAddress } : {}),
    ...(postalCity ? { postalCity } : {}),
    ...(country ? { country } : {}),
    ...(representative ? { representative } : {}),
    ...(clean(environment.CITYWALK_LEGAL_REGISTER_NAME)
      ? { registerName: clean(environment.CITYWALK_LEGAL_REGISTER_NAME) }
      : {}),
    ...(clean(environment.CITYWALK_LEGAL_REGISTER_NUMBER)
      ? { registerNumber: clean(environment.CITYWALK_LEGAL_REGISTER_NUMBER) }
      : {}),
    ...(clean(environment.CITYWALK_LEGAL_VAT_ID)
      ? { vatId: clean(environment.CITYWALK_LEGAL_VAT_ID) }
      : {}),
    ...(phone && isValidLegalPhone(phone) ? { phone } : {}),
    supportEmail: CITYWALK_SUPPORT_EMAIL,
    isConfigured: missingRequiredFields.length === 0,
    publicationApproved: environment.CITYWALK_LEGAL_PUBLICATION_APPROVED === "1",
    missingRequiredFields,
  });
}

export function legalRobots(operator: LegalOperator) {
  return operator.isConfigured && operator.publicationApproved
    ? { index: true, follow: true }
    : { index: false, follow: false };
}
