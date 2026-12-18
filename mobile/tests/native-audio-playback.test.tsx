// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const native = vi.hoisted(() => ({
  mode: vi.fn<() => Promise<void>>(), play: vi.fn(), pause: vi.fn(), seek: vi.fn(),
  lock: vi.fn(), clearLock: vi.fn(), rate: vi.fn(),
  resumeAt: undefined as number | undefined, save: vi.fn(async () => undefined),
  active: new Set<object>(),
  status: { playing: false, isLoaded: true, isBuffering: false, currentTime: 0, duration: 100, error: false },
}));
vi.mock("expo-audio", () => ({
  setAudioModeAsync: native.mode,
  useAudioPlayer: ({ uri }: { uri: string }) => {
    const player = React.useMemo(() => ({ play: native.play, pause: native.pause, seekTo: native.seek, setActiveForLockScreen: native.lock, clearLockScreenControls: native.clearLock, setPlaybackRate: native.rate, currentStatus: native.status, muted: false, volume: 1 }), [uri]);
    React.useEffect(() => { native.active.add(player); return () => { native.active.delete(player); }; }, [player]);
    return player;
  },
  useAudioPlayerStatus: () => native.status,
}));
vi.mock("react-native", () => ({
  View: ({ children, accessibilityRole, accessibilityLabel, onAccessibilityAction }: React.PropsWithChildren<{ accessibilityRole?: string; accessibilityLabel?: string; onAccessibilityAction?: (event: { nativeEvent: { actionName: string } }) => void }>) => accessibilityRole === "adjustable"
    ? <div role="slider" aria-label={accessibilityLabel} onKeyDown={(event) => onAccessibilityAction?.({ nativeEvent: { actionName: event.key === "ArrowRight" ? "increment" : "decrement" } })}>{children}</div>
    : <div>{children}</div>,
  Pressable: ({ children, accessibilityLabel, disabled, onPress }: React.PropsWithChildren<{ accessibilityLabel?: string; disabled?: boolean; onPress?: () => void }>) => <button aria-label={accessibilityLabel} disabled={disabled} onClick={onPress}>{children}</button>,
  StyleSheet: { create: (s: unknown) => s },
}));
vi.mock("../src/lib/audioResume", () => ({ loadAudioResumePosition: async () => native.resumeAt, saveAudioResumePosition: native.save }));
vi.mock("../src/components/NativeIcon", () => ({ NativeIcon: () => null }));
vi.mock("../src/components/ui", () => ({
  AppText: ({ children }: React.PropsWithChildren) => <span>{children}</span>,
  Card: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  StatusMessage: ({ children }: React.PropsWithChildren) => <div role="alert">{children}</div>,
  PrimaryButton: ({ label, busy, onPress }: { label: string; busy?: boolean; onPress: () => void }) => <button disabled={busy} onClick={onPress}>{label}</button>,
}));
vi.mock("../src/localization/LocaleProvider", () => ({ useNativeLocale: () => ({ locale: "en", messages: { audioUnavailable: "Unavailable", retry: "Retry", playAudio: "Play", pauseAudio: "Pause", replayAudio: "Replay", loadingAudio: "Preparing", audioGuide: "Audio guide", skipBackAudio: "Back 15 seconds", skipForwardAudio: "Forward 15 seconds", audioSpeed: "Playback speed {speed}", audioPosition: "Audio position" } }) }));
import { NativeAudioPlayer } from "../src/components/NativeAudioPlayer";
const player = (source = "https://preview.example/api/media/english") => <NativeAudioPlayer source={source} title="Holstentor" assetLocale="en" />;
beforeEach(() => {
  vi.clearAllMocks(); native.mode.mockResolvedValue(undefined); native.resumeAt = undefined;
  native.status = { playing: false, isLoaded: true, isBuffering: false, currentTime: 0, duration: 100, error: false };
});
afterEach(cleanup);
it("prepares background Silent-mode playback before play; actual status drives controls and time", async () => {
  let ready!: () => void;
  native.mode.mockImplementationOnce(() => new Promise<void>(resolve => { ready = resolve; }));
  const view = render(player()); fireEvent.click(screen.getByText("Play"));
  expect(native.play).not.toHaveBeenCalled();
  expect(native.mode).toHaveBeenCalledWith({ playsInSilentMode: true, allowsRecording: false, shouldPlayInBackground: true, interruptionMode: "doNotMix" });
  expect((screen.getByText("Preparing") as HTMLButtonElement).disabled).toBe(true);
  await act(async () => ready());
  expect(native.play).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Play")).toBeTruthy();
  native.status = { ...native.status, playing: true, currentTime: 12 }; view.rerender(player());
  expect(screen.getByText("0:12 / 1:40")).toBeTruthy();
  fireEvent.click(screen.getByText("Pause")); expect(native.pause).toHaveBeenCalledTimes(1);
  native.status = { ...native.status, playing: false }; view.rerender(player());
  await act(async () => fireEvent.click(screen.getByText("Play")));
  expect(native.play).toHaveBeenCalledTimes(2);
});
it("recovers from session failure through Retry without two live players", async () => {
  native.mode.mockRejectedValueOnce(new Error("session failure")); render(player());
  await act(async () => fireEvent.click(screen.getByText("Play")));
  expect(screen.getByRole("alert").textContent).toBe("Unavailable");
  expect(native.play).not.toHaveBeenCalled();
  const first = [...native.active][0]; fireEvent.click(screen.getByText("Retry"));
  expect(native.active.size).toBe(1); expect(native.active.has(first)).toBe(false);
  await act(async () => fireEvent.click(screen.getByText("Play")));
  expect(native.play).toHaveBeenCalledTimes(1);
});
it.each(["unmount", "source change"])("does not play a released source after pending session setup and %s", async (action) => {
  let ready!: () => void;
  native.mode.mockImplementationOnce(() => new Promise<void>(resolve => { ready = resolve; }));
  const view = render(player()); fireEvent.click(screen.getByText("Play"));
  if (action === "unmount") view.unmount(); else view.rerender(player("https://preview.example/api/media/new-source"));
  await act(async () => ready());
  expect(native.play).not.toHaveBeenCalled(); expect(native.active.size).toBe(action === "unmount" ? 0 : 1);
});
it("recovers from a native player error through one replacement", () => {
  const view = render(player()); const first = [...native.active][0];
  native.status = { ...native.status, error: true }; view.rerender(player());
  expect(screen.getByRole("alert")).toBeTruthy();
  native.status = { ...native.status, error: false }; fireEvent.click(screen.getByText("Retry"));
  expect(native.active.size).toBe(1); expect(native.active.has(first)).toBe(false);
  expect(screen.getByText("Play")).toBeTruthy();
});

it("[C2] shows lock-screen and headphone controls once playback starts, and clears them on leave", async () => {
  const view = render(player());
  expect(native.lock).not.toHaveBeenCalled();
  await act(async () => fireEvent.click(screen.getByText("Play")));
  expect(native.lock).toHaveBeenCalledTimes(1);
  expect(native.lock).toHaveBeenCalledWith(true, { title: "Holstentor", artist: "CITYWALK" }, { showSeekBackward: true, showSeekForward: true });
  native.status = { ...native.status, playing: false }; view.rerender(player());
  await act(async () => fireEvent.click(screen.getByText("Play")));
  expect(native.lock).toHaveBeenCalledTimes(1);
  view.unmount();
  expect(native.clearLock).toHaveBeenCalledTimes(1);
});
it("[C2] skips 15 seconds within the narration bounds", async () => {
  native.status = { ...native.status, currentTime: 40 };
  render(player());
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Forward 15 seconds" })));
  expect(native.seek).toHaveBeenLastCalledWith(55);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Back 15 seconds" })));
  expect(native.seek).toHaveBeenLastCalledWith(25);
  cleanup(); native.status = { ...native.status, currentTime: 95 }; render(player());
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Forward 15 seconds" })));
  expect(native.seek).toHaveBeenLastCalledWith(100);
  cleanup(); native.status = { ...native.status, currentTime: 5 }; render(player());
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Back 15 seconds" })));
  expect(native.seek).toHaveBeenLastCalledWith(0);
});
it("[C2] cycles playback speed 1× → 1.25× → 1.5× → 2× → 0.75× → 1×", () => {
  render(player());
  const rates: number[] = [];
  for (let i = 0; i < 5; i++) {
    fireEvent.click(screen.getByRole("button", { name: /^Playback speed / }));
    rates.push(native.rate.mock.calls.at(-1)?.[0] as number);
  }
  expect(rates).toEqual([1.25, 1.5, 2, 0.75, 1]);
  expect(screen.getByRole("button", { name: "Playback speed 1×" })).toBeTruthy();
});
it("[C2] the progress bar is an adjustable control for screen readers", async () => {
  native.status = { ...native.status, currentTime: 30 };
  render(player());
  const slider = screen.getByRole("slider", { name: "Audio position: Holstentor" });
  await act(async () => fireEvent.keyDown(slider, { key: "ArrowRight" }));
  expect(native.seek).toHaveBeenLastCalledWith(45);
  await act(async () => fireEvent.keyDown(slider, { key: "ArrowLeft" }));
  expect(native.seek).toHaveBeenLastCalledWith(15);
});
it("[C2] every control has an accessible name", () => {
  render(player());
  for (const name of ["Back 15 seconds", "Forward 15 seconds", "Playback speed 1×"]) expect(screen.getByRole("button", { name })).toBeTruthy();
  expect(screen.getByRole("slider", { name: "Audio position: Holstentor" })).toBeTruthy();
});
it("[C2] resumes from the saved position on first play, but not after the traveler seeks", async () => {
  native.resumeAt = 42;
  render(player());
  await act(async () => {});
  await act(async () => fireEvent.click(screen.getByText("Play")));
  expect(native.seek).toHaveBeenCalledWith(42);
  expect(native.play).toHaveBeenCalledTimes(1);
  cleanup(); vi.clearAllMocks(); native.resumeAt = 42;
  render(player());
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Forward 15 seconds" })));
  await act(async () => fireEvent.click(screen.getByText("Play")));
  expect(native.seek).not.toHaveBeenCalledWith(42);
});
it("[C2] saves the position on pause and forgets it once the narration ends", () => {
  const view = render(player());
  native.status = { ...native.status, playing: true, currentTime: 20 }; view.rerender(player());
  native.status = { ...native.status, playing: false, currentTime: 33 }; view.rerender(player());
  expect(native.save).toHaveBeenLastCalledWith("https://preview.example/api/media/english", 33, 100);
  native.status = { ...native.status, currentTime: 100 }; view.rerender(player());
  expect(native.save).toHaveBeenLastCalledWith("https://preview.example/api/media/english", 0, 100);
});
