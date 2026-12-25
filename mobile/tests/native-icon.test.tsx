// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ os: "android", fontScale: 1, last: undefined as undefined | { size: number; style?: unknown } }));
vi.mock("react-native", () => ({
  Platform: { get OS() { return state.os; } },
  useWindowDimensions: () => ({ fontScale: state.fontScale, width: 390, height: 844 }),
}));
vi.mock("expo-symbols", () => ({
  SymbolView: (props: { size: number; style?: unknown }) => { state.last = { size: props.size, style: props.style }; return <span />; },
}));
import { NativeIcon } from "../src/components/NativeIcon";

afterEach(() => { cleanup(); state.os = "android"; state.fontScale = 1; state.last = undefined; });

describe("NativeIcon with large system text", () => {
  it("keeps the normal size when text is not enlarged", () => {
    render(<NativeIcon ios="map" android="map" size={22} />);
    expect(state.last).toEqual({ size: 22, style: undefined });
  });
  it("on Android draws the glyph smaller so it lands at the box size", () => {
    state.fontScale = 2;
    render(<NativeIcon ios="map" android="map" size={22} />);
    expect(state.last?.size).toBe(11);
    expect(state.last?.style).toMatchObject({ width: 22, height: 22 });
  });
  it("does not change iOS", () => {
    state.os = "ios"; state.fontScale = 2;
    render(<NativeIcon ios="map" android="map" size={22} />);
    expect(state.last).toEqual({ size: 22, style: undefined });
  });
});
