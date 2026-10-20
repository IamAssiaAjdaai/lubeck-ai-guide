// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";

it("defers the unchanged Apple library initialization until its request-scoped loader is called", () => {
  const sdk = { SignedDataVerifier: class {}, AppStoreServerAPIClient: class {} };
  const requireSdk = vi.fn(() => sdk);
  const cjsModule = { exports: undefined as unknown };
  runInNewContext(readFileSync(new URL("./apple-sdk.server.cjs", import.meta.url), "utf8"), { module: cjsModule, require: requireSdk });
  expect(requireSdk).not.toHaveBeenCalled();
  const load = cjsModule.exports as () => typeof sdk;
  expect(load()).toBe(sdk);
  expect(requireSdk).toHaveBeenCalledExactlyOnceWith("@apple/app-store-server-library");
});
