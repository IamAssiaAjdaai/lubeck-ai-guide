import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Short-lived, signed, single-entity preview tokens (#516).
 * The token is the only thing a phone receives: it carries no session,
 * user id or secret, only which record and until when.
 */
export const PREVIEW_ENTITIES = ["place", "tour", "city"] as const;
export type PreviewEntity = (typeof PREVIEW_ENTITIES)[number];
export const PREVIEW_TTL_SECONDS = 15 * 60;

type Payload = Readonly<{ v: 1; e: PreviewEntity; i: number; x: number; n: string }>;
export type PreviewGrant = Readonly<{ entity: PreviewEntity; id: number; expiresAt: number }>;

/** A key used only for preview tokens, derived from the server auth secret. */
export function derivePreviewKey(authSecret: string): Buffer {
  if (authSecret.length < 32) throw new Error("Preview signing needs a 32+ character server secret.");
  return createHmac("sha256", authSecret).update("citywalk:preview-token:v1").digest();
}

const sign = (key: Buffer, body: string) => createHmac("sha256", key).update(body).digest("base64url");

export function createPreviewToken(key: Buffer, entity: PreviewEntity, id: number, nowSeconds: number, ttlSeconds = PREVIEW_TTL_SECONDS): string {
  if (!PREVIEW_ENTITIES.includes(entity) || !Number.isSafeInteger(id) || id < 1) throw new Error("Invalid preview target.");
  const payload: Payload = { v: 1, e: entity, i: id, x: Math.floor(nowSeconds) + ttlSeconds, n: randomBytes(6).toString("base64url") };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(key, body)}`;
}

/** Returns the grant, or null for any malformed, forged or expired token. */
export function verifyPreviewToken(key: Buffer, token: string, nowSeconds: number): PreviewGrant | null {
  if (typeof token !== "string" || token.length > 300) return null;
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(key, body));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  let payload: Payload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Payload;
  } catch {
    return null;
  }
  if (payload?.v !== 1 || !PREVIEW_ENTITIES.includes(payload.e) || !Number.isSafeInteger(payload.i) || payload.i < 1) return null;
  if (!Number.isSafeInteger(payload.x) || payload.x <= nowSeconds || payload.x > nowSeconds + PREVIEW_TTL_SECONDS) return null;
  return { entity: payload.e, id: payload.i, expiresAt: payload.x };
}
