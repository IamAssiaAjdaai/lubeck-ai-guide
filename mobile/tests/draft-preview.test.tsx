// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ locale: "en", token: "body.sig" as string | string[] | undefined, fetch: vi.fn(), setItem: vi.fn() }));
vi.mock("expo-router", () => ({ useLocalSearchParams: () => ({ token: state.token }) }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { setItem: state.setItem, getItem: vi.fn() } }));
vi.mock("react-native", () => ({
  Platform: { OS: "ios" },
  StyleSheet: { create: (s: unknown) => s, hairlineWidth: 1 },
  View: ({ children, testID }: React.PropsWithChildren<{ testID?: string }>) => <div data-testid={testID}>{children}</div>,
}));
vi.mock("../src/localization/LocaleProvider", () => ({ useNativeLocale: () => ({ locale: state.locale, direction: state.locale === "ar" ? "rtl" : "ltr" }) }));
vi.mock("../src/lib/api/environment", () => ({ getConfiguredApiOrigin: () => "https://citywalk.example" }));
vi.mock("../src/components/NativeIcon", () => ({ NativeIcon: () => null }));
vi.mock("../src/components/CitywalkLoading", () => ({ CitywalkLoading: () => <i data-testid="loading" /> }));
vi.mock("../src/components/ui", () => ({
  Screen: ({ children }: React.PropsWithChildren) => <main>{children}</main>,
  AppText: ({ children }: React.PropsWithChildren) => <p>{children}</p>,
  EmptyState: ({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) => <section><h1>{title}</h1><p>{description}</p>{action}</section>,
}));

import DraftPreviewScreen from "../src/app/preview/[token]";

const draft = { kind: "tour", cityName: "Lübeck", status: "draft", title: "Old town walk", shortDescription: "Gates and gables", sections: [{ heading: "About", body: "Start at the gate." }], stops: ["Holstentor", "Rathaus"], createdByUserId: "staff-1" };
const respond = (status: number, body: unknown) => state.fetch.mockResolvedValue(new Response(JSON.stringify(body), { status }));

beforeEach(() => { vi.stubGlobal("fetch", state.fetch); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); state.fetch.mockReset(); state.setItem.mockReset(); state.locale = "en"; state.token = "body.sig"; });

describe("native draft preview (#535)", () => {
  it("shows the banner and the draft's content only", async () => {
    respond(200, { preview: draft });
    const { container } = render(<DraftPreviewScreen />);
    expect((await screen.findByTestId("draft-preview-banner")).textContent).toContain("Draft preview");
    for (const text of ["Lübeck · Walk", "Old town walk", "Gates and gables", "Holstentor", "Rathaus", "Start at the gate."]) expect(screen.getByText(text)).toBeTruthy();
    expect(container.textContent).not.toContain("staff-1");
  });

  it("sends the token once, in the body, without cookies or caching, and stores nothing", async () => {
    respond(200, { preview: draft });
    render(<DraftPreviewScreen />);
    await screen.findByTestId("draft-preview-banner");
    expect(state.fetch).toHaveBeenCalledOnce();
    const [url, init] = state.fetch.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toBe("https://citywalk.example/api/preview");
    expect(init).toMatchObject({ method: "POST", body: JSON.stringify({ token: "body.sig" }), credentials: "omit", cache: "no-store" });
    expect(state.setItem).not.toHaveBeenCalled();
  });

  it.each([400, 410])("shows the expired message for %i and does not retry", async (status) => {
    respond(status, { error: "x" });
    render(<DraftPreviewScreen />);
    expect(await screen.findByText("This preview link has expired")).toBeTruthy();
    expect(state.fetch).toHaveBeenCalledOnce();
    expect(screen.queryByTestId("draft-preview-banner")).toBeNull();
  });

  it("does not call an outage an expired link", async () => {
    state.fetch.mockRejectedValue(new Error("offline"));
    render(<DraftPreviewScreen />);
    expect(await screen.findByText("This content is temporarily unavailable.")).toBeTruthy();
    expect(state.fetch).toHaveBeenCalledOnce();
  });

  it("drops the first draft when a second code is scanned", async () => {
    respond(200, { preview: draft });
    const view = render(<DraftPreviewScreen />);
    await screen.findByText("Old town walk");
    state.fetch.mockReturnValue(new Promise(() => undefined));
    state.token = "other.sig";
    view.rerender(<DraftPreviewScreen />);
    expect(screen.queryByText("Old town walk")).toBeNull();
    expect(screen.getByTestId("loading")).toBeTruthy();
  });

  it("localizes the banner", async () => {
    state.locale = "ar";
    respond(200, { preview: draft });
    render(<DraftPreviewScreen />);
    expect((await screen.findByTestId("draft-preview-banner")).textContent).toContain("معاينة مسودة");
  });
});
