import "server-only";

import ipaddr from "ipaddr.js";

type Environment = Readonly<Record<string, string | undefined>>;

/** Shared bucket when a deployed edge request carries no usable client address. */
export const MISSING_CLIENT_IP_BUCKET = "missing-client-ip";

export type ClientIpBucket = Readonly<{
  /** Rate-limit identity: an IPv4 address or an IPv6 /64 prefix. */
  bucket: string;
  source: "cf-connecting-ip" | "x-forwarded-for" | "missing";
}>;

export function isDeployedEdge(environment: Environment = process.env): boolean {
  const runtime = environment.CITYWALK_RUNTIME_ENV?.trim().toLowerCase();
  return runtime === "production" || runtime === "preview";
}

/**
 * Normalizes one address into a rate-limit bucket. IPv6 clients are grouped
 * per /64 so rotating addresses inside one allocation shares a bucket.
 */
function toBucket(value: string | null | undefined): string | undefined {
  const candidate = value?.trim();
  if (!candidate || candidate.length > 64 || !ipaddr.isValid(candidate)) return;
  let address = ipaddr.parse(candidate);
  if (address.kind() === "ipv6" && (address as ipaddr.IPv6).isIPv4MappedAddress()) {
    address = (address as ipaddr.IPv6).toIPv4Address();
  }
  if (address.kind() === "ipv4") return address.toString();
  const parts = (address as ipaddr.IPv6).parts.slice(0, 4).map((part) => part.toString(16));
  return `${parts.join(":")}::/64`;
}

/**
 * Resolves the client identity for abuse limiting.
 *
 * On the deployed Cloudflare edge only `cf-connecting-ip` is trusted: Cloudflare
 * sets it for every request that reaches the Worker, while the first
 * `x-forwarded-for` entry is client-controlled. `x-forwarded-for` is read only
 * outside production and preview (local development and tests).
 */
export function resolveClientIpBucket(
  request: Request,
  environment: Environment = process.env,
): ClientIpBucket {
  const edge = toBucket(request.headers.get("cf-connecting-ip"));
  if (edge) return { bucket: edge, source: "cf-connecting-ip" };
  if (!isDeployedEdge(environment)) {
    const forwarded = toBucket(request.headers.get("x-forwarded-for")?.split(",")[0]);
    if (forwarded) return { bucket: forwarded, source: "x-forwarded-for" };
  }
  return { bucket: MISSING_CLIENT_IP_BUCKET, source: "missing" };
}
