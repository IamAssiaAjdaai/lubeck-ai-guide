import { readPracticalInfo, type PlacePracticalInfo } from "./practicalInfo";

/** Public partner branding (#487), shared by the server, Public Web and the app. */
export const PARTNER_TYPES = ["museum", "hotel", "attraction"] as const;
export type PartnerType = (typeof PARTNER_TYPES)[number];

/** Address, phone, website and hours. Prices belong to the partner's places. */
export type PartnerContact = Omit<PlacePracticalInfo, "admissionPrice">;

export type PublicPartnerLogo = Readonly<{
  url: string;
  width?: number;
  height?: number;
  attribution?: Readonly<{ text: string; creator?: string }>;
}>;

export type PublicPartner = Readonly<{
  slug: string;
  type: PartnerType;
  name: string;
  logo?: PublicPartnerLogo;
  contact?: PartnerContact;
}>;

const record = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
const filled = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;
const size = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;

function readLogo(value: unknown): PublicPartnerLogo | undefined {
  const source = record(value);
  const url = filled(source?.url);
  // Same-origin media path or HTTPS only.
  if (!source || !url || !(/^\/(?!\/)/.test(url) || url.startsWith("https://"))) return undefined;
  const width = size(source.width);
  const height = size(source.height);
  const attribution = record(source.attribution);
  const text = filled(attribution?.text);
  const creator = filled(attribution?.creator);
  return {
    url,
    ...(width ? { width } : {}),
    ...(height ? { height } : {}),
    ...(text ? { attribution: { text, ...(creator ? { creator } : {}) } } : {}),
  };
}

/**
 * Reads branding from an untrusted API payload. Bad branding is dropped and
 * never hides the place or walk; unknown types from a newer server are ignored.
 */
export function readPublicPartner(value: unknown): PublicPartner | undefined {
  const source = record(value);
  const slug = filled(source?.slug);
  const name = filled(source?.name);
  const type = PARTNER_TYPES.find((candidate) => candidate === source?.type);
  if (!source || !slug || !name || !type) return undefined;
  const logo = readLogo(source.logo);
  const info = readPracticalInfo({ ...record(source.contact), admissionPrice: undefined });
  return { slug, type, name, ...(logo ? { logo } : {}), ...(info ? { contact: info } : {}) };
}
