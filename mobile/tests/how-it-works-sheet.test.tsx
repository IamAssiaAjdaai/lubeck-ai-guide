// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { howItWorksCopy } from "../src/lib/howItWorksCopy";

const state = vi.hoisted(() => ({ locale: "en", seen: null as string | null, setItem: vi.fn() }));
vi.mock("react-native", () => ({
  StyleSheet: { create: (s: unknown) => s },
  View: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  Modal: ({ children, visible }: React.PropsWithChildren<{ visible: boolean }>) => visible ? <div role="dialog">{children}</div> : null,
}));
vi.mock("react-native-safe-area-context", () => ({ SafeAreaView: ({ children }: React.PropsWithChildren) => <div>{children}</div> }));
vi.mock("../src/components/NativeIcon", () => ({ NativeIcon: () => null }));
vi.mock("../src/components/ui", () => ({
  AppText: ({ children, testID }: React.PropsWithChildren<{ testID?: string }>) => <p data-testid={testID}>{children}</p>,
  PrimaryButton: ({ label, onPress }: { label: string; onPress: () => void }) => <button onClick={onPress}>{label}</button>,
}));
vi.mock("../src/lib/motion", () => ({ useReducedMotion: () => true }));
vi.mock("../src/localization/LocaleProvider", () => ({ useNativeLocale: () => ({ locale: state.locale }) }));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: vi.fn(async () => state.seen), setItem: (k: string, v: string) => state.setItem(k, v) },
}));
import { HowItWorksOnFirstVisit } from "../src/components/HowItWorksSheet";

afterEach(() => { cleanup(); state.locale = "en"; state.seen = null; state.setItem.mockClear(); });

describe("how it works intro on the city page", () => {
  it("shows three steps the first time and remembers it after Start exploring", async () => {
    const copy = howItWorksCopy.en;
    render(<HowItWorksOnFirstVisit />);
    await screen.findByRole("dialog");
    expect(screen.getByText(copy.steps[0].title)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: copy.next }));
    expect(screen.getByText(copy.steps[1].title)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: copy.next }));
    expect(screen.getByText(copy.steps[2].title)).toBeTruthy();
    expect(screen.queryByRole("button", { name: copy.skip })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: copy.done }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(state.setItem).toHaveBeenCalledWith("citywalk:how-it-works:v1", "seen");
  });

  it("can be skipped at the first step", async () => {
    render(<HowItWorksOnFirstVisit />);
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: howItWorksCopy.en.skip }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(state.setItem).toHaveBeenCalled();
  });

  it("does not show again once seen, and speaks the traveler's language", async () => {
    state.seen = "seen";
    render(<HowItWorksOnFirstVisit />);
    await new Promise(r => setTimeout(r, 20));
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();
    state.seen = null; state.locale = "de";
    render(<HowItWorksOnFirstVisit />);
    await screen.findByText(howItWorksCopy.de.steps[0].title);
  });
});
