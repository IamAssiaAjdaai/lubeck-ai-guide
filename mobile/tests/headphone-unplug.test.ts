import { beforeEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({ module: null as unknown }));
vi.mock("expo-modules-core", () => ({ requireOptionalNativeModule: () => native.module }));

import { onHeadphonesUnplugged } from "../src/lib/headphoneUnplug";

beforeEach(() => { native.module = null; });

describe("onHeadphonesUnplugged (#498)", () => {
  it("does nothing on iOS and in builds without the module", () => {
    const listener = vi.fn();
    expect(() => onHeadphonesUnplugged(listener)()).not.toThrow();
    expect(listener).not.toHaveBeenCalled();
  });

  it("forwards the Android event and unsubscribes", () => {
    const remove = vi.fn();
    const addListener = vi.fn((_event: string, _listener: () => void) => ({ remove }));
    native.module = { addListener };
    const listener = vi.fn();
    const stop = onHeadphonesUnplugged(listener);
    expect(addListener.mock.calls[0]![0]).toBe("onAudioBecomingNoisy");
    addListener.mock.calls[0]![1]();
    expect(listener).toHaveBeenCalledOnce();
    stop();
    expect(remove).toHaveBeenCalledOnce();
  });
});
