export const MOBILE_API_ENVIRONMENTS = [
  "development",
  "preview",
  "production",
] as const;

export type MobileApiEnvironment = (typeof MOBILE_API_ENVIRONMENTS)[number];

export type ApiOriginInput = Readonly<{
  environment?: string;
  configuredOrigin?: string;
}>;

const PRODUCTION_API_ORIGIN = "https://getcitywalk.com";

function developmentFallbackOrigin(): string | undefined {
  // Metro removes this fallback from release bundles. Missing release config fails closed.
  if (process.env.NODE_ENV === "production" || (typeof __DEV__ !== "undefined" && !__DEV__)) return undefined;
  return "http://localhost:3000";
}

export function resolveApiOrigin({
  environment = "development",
  configuredOrigin,
}: ApiOriginInput): string {
  if (!MOBILE_API_ENVIRONMENTS.includes(environment as MobileApiEnvironment)) {
    throw new Error("Unsupported CITYWALK mobile API environment.");
  }

  const mode = environment as MobileApiEnvironment;
  const candidate = configuredOrigin?.trim() ||
    (mode === "development" ? developmentFallbackOrigin() : undefined);

  if (!candidate) {
    throw new Error(`A CITYWALK API origin is required for ${mode} builds.`);
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("CITYWALK API origin must be an absolute URL.");
  }

  if (
    parsed.username ||
    parsed.password ||
    parsed.pathname !== "/" ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error("CITYWALK API origin must contain only scheme and host.");
  }

  if (mode === "development") {
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Development API origin must use HTTP or HTTPS.");
    }
  } else if (parsed.protocol !== "https:") {
    throw new Error(`${mode} API origin must use HTTPS.`);
  }

  if (mode !== "development" && isLocalHostname(parsed.hostname)) {
    throw new Error(`${capitalize(mode)} API origin cannot target a local host.`);
  }
  if (mode === "production" && parsed.origin !== PRODUCTION_API_ORIGIN) {
    throw new Error(`Production CITYWALK API origin must be ${PRODUCTION_API_ORIGIN}.`);
  }

  return parsed.origin;
}

export function getConfiguredApiOrigin(): string {
  const environment = process.env.EXPO_PUBLIC_CITYWALK_ENV;
  if (typeof __DEV__ !== "undefined" && !__DEV__ && (!environment || environment === "development")) {
    throw new Error("Release bundles require an explicit CITYWALK preview or production environment.");
  }
  const configuredOrigin = process.env.EXPO_PUBLIC_CITYWALK_API_ORIGIN;
  if (typeof __DEV__ !== "undefined" && __DEV__ && environment === "development" &&
      configuredOrigin === "http://127.0.0.1:3097") {
    // Keep the native bridge import inside the development-only branch for release bundling.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const source = require("react-native").NativeModules.SourceCode;
    const scriptURL = source?.getConstants?.().scriptURL ?? source?.scriptURL;
    const lanOrigin = editorialOriginFromMetro(scriptURL);
    if (lanOrigin) return lanOrigin;
  }
  return resolveApiOrigin({ environment, configuredOrigin });
}

export function isPrivateEditorialOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    const host = url.hostname;
    const privateAddress = /^(?:192\.168\.\d+|10\.\d+\.\d+|172\.(?:1[6-9]|2[0-9]|3[01])\.\d+)\.\d+$/.test(host);
    return origin === url.origin && url.protocol === "http:" && url.port === "3097" &&
      (privateAddress || host === "localhost" || host === "127.0.0.1");
  } catch {
    return false;
  }
}

export function editorialOriginFromMetro(scriptURL: unknown): string | undefined {
  if (typeof scriptURL !== "string") return;
  try {
    const url = new URL(scriptURL);
    if (url.protocol !== "http:" || url.port !== "8083" || url.username || url.password) return;
    const origin = "http://" + url.hostname + ":3097";
    if (isPrivateEditorialOrigin(origin)) return origin;
  } catch {
    return;
  }
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname
    .toLowerCase()
    .replace(/\.$/, "")
    .replace(/^\[|\]$/g, "");
  const isIpv6 = normalized.includes(":");
  return (
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    normalized === "0.0.0.0" ||
    normalized.startsWith("127.") ||
    (isIpv6 && (
      normalized === "::1" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      /^fe[89ab]/.test(normalized)
    )) ||
    normalized.startsWith("10.") ||
    normalized.startsWith("169.254.") ||
    normalized.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(normalized)
  );
}
