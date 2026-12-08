import { afterEach, describe, expect, it, vi } from "vitest";

import { editorialOriginFromMetro, getConfiguredApiOrigin, isPrivateEditorialOrigin, resolveApiOrigin } from "../src/lib/api/environment";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("mobile API origin", () => {
  it("derives private editorial API access only from the development Metro port", () => {
    expect(editorialOriginFromMetro("http://192.168.0.94:8083/index.bundle")).toBe("http://192.168.0.94:3097");
    expect(editorialOriginFromMetro("http://127.0.0.1:8083/index.bundle")).toBe("http://127.0.0.1:3097");
    expect(editorialOriginFromMetro("http://getcitywalk.com:8083/index.bundle")).toBeUndefined();
    expect(editorialOriginFromMetro("http://192.168.0.94:8081/index.bundle")).toBeUndefined();
    expect(isPrivateEditorialOrigin("http://192.168.0.94.example.com:3097")).toBe(false);
  });

  it("uses a local development default", () => {
    expect(resolveApiOrigin({ environment: "development" })).toBe("http://localhost:3000");
    expect(resolveApiOrigin({ environment: "development", configuredOrigin: "http://localhost:3000" })).toBe("http://localhost:3000");
    vi.stubGlobal("__DEV__", true);
    vi.stubEnv("EXPO_PUBLIC_CITYWALK_ENV", undefined);
    vi.stubEnv("EXPO_PUBLIC_CITYWALK_API_ORIGIN", undefined);
    expect(getConfiguredApiOrigin()).toBe("http://localhost:3000");
  });

  it.each([undefined, "development"])("rejects a release bundle with environment %s before it can default to localhost", environment => {
    vi.stubGlobal("__DEV__", false);
    vi.stubEnv("EXPO_PUBLIC_CITYWALK_ENV", environment);
    vi.stubEnv("EXPO_PUBLIC_CITYWALK_API_ORIGIN", undefined);
    expect(() => getConfiguredApiOrigin()).toThrow("Release bundles require an explicit CITYWALK preview or production environment");
  });

  it("accepts a LAN origin only for development", () => {
    expect(resolveApiOrigin({ environment: "development", configuredOrigin: "http://192.168.1.20:3000" }))
      .toBe("http://192.168.1.20:3000");
    expect(() => resolveApiOrigin({ environment: "production", configuredOrigin: "https://192.168.1.20" }))
      .toThrow("cannot target a local host");
  });

  it("accepts public HTTPS origins in preview", () => {
    expect(resolveApiOrigin({ environment: "preview", configuredOrigin: "https://citywalk-preview.workers.dev" }))
      .toBe("https://citywalk-preview.workers.dev");
    expect(resolveApiOrigin({ environment: "preview", configuredOrigin: "https://preview.citywalk.example" }))
      .toBe("https://preview.citywalk.example");
    expect(() => resolveApiOrigin({ environment: "preview", configuredOrigin: "http://preview.citywalk.example" }))
      .toThrow("must use HTTPS");
  });

  it.each([
    "https://localhost.",
    "https://app.local",
    "https://127.0.0.2",
    "https://169.254.10.4",
    "https://10.0.0.2",
    "https://172.31.2.3",
    "https://192.168.1.20",
    "https://[::1]",
    "https://[fd00::1]",
    "https://[fe80::1]",
  ])("rejects local or private non-development origin %s", (origin) => {
    expect(() => resolveApiOrigin({ environment: "preview", configuredOrigin: origin }))
      .toThrow("cannot target a local host");
    expect(() => resolveApiOrigin({ environment: "production", configuredOrigin: origin }))
      .toThrow("cannot target a local host");
  });

  it("requires the canonical production API origin", () => {
    expect(resolveApiOrigin({ environment: "production", configuredOrigin: "https://getcitywalk.com" }))
      .toBe("https://getcitywalk.com");
    expect(() => resolveApiOrigin({ environment: "production" }))
      .toThrow("required for production builds");
    for (const origin of ["https://api.citywalk.example", "https://getcitywalk.com:8443"]) {
      expect(() => resolveApiOrigin({ environment: "production", configuredOrigin: origin }))
        .toThrow("must be https://getcitywalk.com");
    }
    expect(() => resolveApiOrigin({ environment: "production", configuredOrigin: "http://citywalk.example" }))
      .toThrow("must use HTTPS");
  });

  it("rejects origins containing paths, credentials, query strings, or fragments", () => {
    for (const origin of [
      "https://user:secret@citywalk.example",
      "https://citywalk.example/api",
      "https://citywalk.example?target=other",
      "https://citywalk.example#other",
    ]) {
      expect(() => resolveApiOrigin({ environment: "production", configuredOrigin: origin }))
        .toThrow("only scheme and host");
    }
  });
});
