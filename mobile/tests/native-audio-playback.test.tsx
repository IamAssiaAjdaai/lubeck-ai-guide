// @vitest-environment jsdom
// #498: one app-wide narration player (NarrationProvider) with place-screen controls
// and a persistent mini-player.
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Status = { playing: boolean; isLoaded: boolean; isBuffering: boolean; currentTime: number; duration: number; error: boolean; didJustFinish?: boolean };
const native = vi.hoisted(() => ({
  mode: vi.fn<() => Promise<void>>(), play: vi.fn(), pause: vi.fn(), seek: vi.fn(async () => undefined), replace: vi.fn(),
  lock: vi.fn(), updateLock: vi.fn(), clearLock: vi.fn(), rate: vi.fn(), push: vi.fn(), created: 0,
  count: vi.fn(),
  unplug: undefined as (() => void) | undefined,
  resumeAt: undefined as number | undefined, save: vi.fn(async () => undefined),
  status: {} as Status,
}));
vi.mock("expo-audio", () => ({
  setAudioModeAsync: native.mode,
  useAudioPlayer: () => React.useMemo(() => {
    native.created += 1;
    return { play: native.play, pause: native.pause, seekTo: native.seek, replace: native.replace, setActiveForLockScreen: native.lock, updateLockScreenMetadata: native.updateLock, clearLockScreenControls: native.clearLock, setPlaybackRate: native.rate, currentStatus: native.status, muted: false, volume: 1 };
  }, []),
  useAudioPlayerStatus: () => native.status,
}));
vi.mock("expo-router", async () => {
  const { useEffect } = await import("react");
  return { useRouter: () => ({ push: native.push }), useFocusEffect: (callback: () => void) => useEffect(callback, [callback]) };
});
vi.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }) }));
vi.mock("react-native", () => ({
  View: ({ children, accessibilityRole, accessibilityLabel, onAccessibilityAction }: React.PropsWithChildren<{ accessibilityRole?: string; accessibilityLabel?: string; onAccessibilityAction?: (event: { nativeEvent: { actionName: string } }) => void }>) => accessibilityRole === "adjustable"
    ? <div role="slider" aria-label={accessibilityLabel} onKeyDown={(event) => onAccessibilityAction?.({ nativeEvent: { actionName: event.key === "ArrowRight" ? "increment" : "decrement" } })}>{children}</div>
    : <div>{children}</div>,
  Pressable: ({ children, accessibilityLabel, disabled, onPress }: React.PropsWithChildren<{ accessibilityLabel?: string; disabled?: boolean; onPress?: () => void }>) => <button aria-label={accessibilityLabel} disabled={disabled} onClick={onPress}>{children}</button>,
  StyleSheet: { create: (s: unknown) => s, hairlineWidth: 1 },
}));
vi.mock("../src/lib/audioResume", () => ({ loadAudioResumePosition: async () => native.resumeAt, saveAudioResumePosition: native.save }));
vi.mock("../src/lib/partnerListenCounts", () => ({ countPartnerListen: native.count }));
vi.mock("../src/lib/headphoneUnplug", () => ({
  onHeadphonesUnplugged: (listener: () => void) => { native.unplug = listener; return () => { native.unplug = undefined; }; },
}));
vi.mock("../src/components/NativeIcon", () => ({ NativeIcon: () => null }));
vi.mock("../src/components/ui", () => ({
  AppText: ({ children }: React.PropsWithChildren) => <span>{children}</span>,
  Card: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  StatusMessage: ({ children }: React.PropsWithChildren) => <div role="alert">{children}</div>,
  PrimaryButton: ({ label, busy, onPress }: { label: string; busy?: boolean; onPress: () => void }) => <button disabled={busy} onClick={onPress}>{label}</button>,
}));
vi.mock("../src/localization/LocaleProvider", () => ({ useNativeLocale: () => ({ locale: "en", direction: "ltr", messages: { audioUnavailable: "Unavailable", retry: "Retry", playAudio: "Play", pauseAudio: "Pause", replayAudio: "Replay", loadingAudio: "Preparing", audioGuide: "Audio guide", skipBackAudio: "Back 15 seconds", skipForwardAudio: "Forward 15 seconds", audioSpeed: "Playback speed {speed}", audioPosition: "Audio position", openAudioGuide: "Open audio guide", stopAudio: "Stop audio" } }) }));

import { NativeAudioPlayer } from "../src/components/NativeAudioPlayer";
import { NarrationMiniPlayer } from "../src/components/NarrationMiniPlayer";
import { NarrationProvider } from "../src/lib/narration/NarrationProvider";

const SRC = "https://preview.example/api/media/english";
const HREF = "/city/lubeck/place/holstentor";
function App({ place = true, source = SRC, title = "Holstentor" }: { place?: boolean; source?: string; title?: string }) {
  return (
    <NarrationProvider>
      {place ? <NativeAudioPlayer source={source} title={title} assetLocale="en" href={HREF} durationSeconds={100} /> : <p>Other screen</p>}
      <NarrationMiniPlayer />
    </NarrationProvider>
  );
}
const idle = (): Status => ({ playing: false, isLoaded: true, isBuffering: false, currentTime: 0, duration: 100, error: false });
async function press(name: string | RegExp) { await act(async () => fireEvent.click(screen.getByRole("button", { name }))); }
async function startPlayback(view: ReturnType<typeof render>, at = 0) {
  await act(async () => fireEvent.click(screen.getByText("Play")));
  native.status = { ...native.status, playing: true, currentTime: at }; view.rerender(<App />);
}

beforeEach(() => {
  vi.clearAllMocks(); native.created = 0; native.mode.mockResolvedValue(undefined); native.resumeAt = undefined;
  native.status = idle();
});
afterEach(cleanup);

describe("place-screen narration controls", () => {
  it("prepares background Silent-mode playback, loads the source on Play, and status drives controls", async () => {
    let ready!: () => void;
    native.mode.mockImplementationOnce(() => new Promise<void>(resolve => { ready = resolve; }));
    const view = render(<App />);
    expect(native.replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Play"));
    expect(native.mode).toHaveBeenCalledWith({ playsInSilentMode: true, allowsRecording: false, shouldPlayInBackground: true, interruptionMode: "doNotMix" });
    expect((screen.getByText("Preparing") as HTMLButtonElement).disabled).toBe(true);
    expect(native.play).not.toHaveBeenCalled();
    await act(async () => ready());
    expect(native.replace).toHaveBeenCalledWith({ uri: SRC });
    expect(native.play).toHaveBeenCalledTimes(1);
    native.status = { ...native.status, playing: true, currentTime: 12 }; view.rerender(<App />);
    expect(screen.getByText("0:12 / 1:40")).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByText("Pause")));
    expect(native.pause).toHaveBeenCalledTimes(1);
    native.status = { ...native.status, playing: false }; view.rerender(<App />);
    await act(async () => fireEvent.click(screen.getByText("Play")));
    expect(native.play).toHaveBeenCalledTimes(2);
    expect(native.replace).toHaveBeenCalledTimes(1);
    expect(native.created).toBe(1);
  });

  it("counts one play and one completed play for partner stops only (#495)", async () => {
    const stop = { citySlug: "lubeck", placeSlug: "holstentor" };
    const player = (partnerStop?: typeof stop) => <NarrationProvider><NativeAudioPlayer source={SRC} title="Holstentor" assetLocale="de" durationSeconds={100} partnerStop={partnerStop} /></NarrationProvider>;
    const listen = async (view: ReturnType<typeof render>, partnerStop?: typeof stop) => {
      const to = (status: Partial<Status>) => { native.status = { ...idle(), ...status }; view.rerender(player(partnerStop)); };
      await act(async () => fireEvent.click(screen.getByText("Play")));
      to({ playing: true, currentTime: 5 }); to({ currentTime: 6 }); to({ playing: true, currentTime: 7 });
      to({ currentTime: 100, didJustFinish: true });
      await act(async () => fireEvent.click(screen.getByText("Replay")));
      to({ playing: true, currentTime: 1 }); to({ currentTime: 100, didJustFinish: true });
    };
    await listen(render(player(stop)), stop);
    expect(native.count.mock.calls).toEqual([[stop, "play", "de"], [stop, "complete", "de"]]);
    cleanup(); native.count.mockClear(); native.status = idle();
    await listen(render(player()));
    expect(native.count).not.toHaveBeenCalled();
  });

  it("sends preview headers with the source", async () => {
    render(<NarrationProvider><NativeAudioPlayer source={SRC} headers={{ "x-preview": "1" }} title="Holstentor" /></NarrationProvider>);
    await act(async () => fireEvent.click(screen.getByText("Play")));
    expect(native.replace).toHaveBeenCalledWith({ uri: SRC, headers: { "x-preview": "1" } });
  });

  it("shows session failures inline and recovers through Retry", async () => {
    native.mode.mockRejectedValueOnce(new Error("session failure"));
    render(<App />);
    await act(async () => fireEvent.click(screen.getByText("Play")));
    expect(screen.getByRole("alert").textContent).toBe("Unavailable");
    expect(native.play).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByText("Retry")));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(native.play).toHaveBeenCalledTimes(1);
  });

  it("recovers from a native player error by loading the source again", async () => {
    const view = render(<App />);
    await startPlayback(view);
    native.status = { ...native.status, playing: false, error: true }; view.rerender(<App />);
    expect(screen.getByRole("alert")).toBeTruthy();
    native.status = idle();
    await act(async () => fireEvent.click(screen.getByText("Retry")));
    expect(native.replace).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("[C2] shows lock-screen and headphone controls once, and updates them for the next narration", async () => {
    const view = render(<App />);
    expect(native.lock).not.toHaveBeenCalled();
    await startPlayback(view, 30);
    expect(native.lock).toHaveBeenCalledWith(true, { title: "Holstentor", artist: "CITYWALK" }, { showSeekBackward: true, showSeekForward: true });
    view.rerender(<App source="https://preview.example/api/media/rathaus" title="Rathaus" />);
    await act(async () => fireEvent.click(screen.getByText("Play")));
    expect(native.lock).toHaveBeenCalledTimes(1);
    expect(native.updateLock).toHaveBeenCalledWith({ title: "Rathaus", artist: "CITYWALK" });
    expect(native.save).toHaveBeenCalledWith(SRC, 30, 100);
  });

  it("[C2] skips 15 seconds within the narration bounds", async () => {
    const view = render(<App />);
    await startPlayback(view, 40);
    await press("Forward 15 seconds"); expect(native.seek).toHaveBeenLastCalledWith(55);
    await press("Back 15 seconds"); expect(native.seek).toHaveBeenLastCalledWith(25);
    native.status = { ...native.status, currentTime: 95 }; view.rerender(<App />);
    await press("Forward 15 seconds"); expect(native.seek).toHaveBeenLastCalledWith(100);
    native.status = { ...native.status, currentTime: 5 }; view.rerender(<App />);
    await press("Back 15 seconds"); expect(native.seek).toHaveBeenLastCalledWith(0);
  });

  it("[C2] keeps seek controls disabled until this narration is loaded", () => {
    render(<App />);
    expect((screen.getByRole("button", { name: "Forward 15 seconds" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Back 15 seconds" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("[C2] cycles playback speed 1× → 1.25× → 1.5× → 2× → 0.75× → 1× and keeps it for the next narration", async () => {
    const view = render(<App />);
    const rates: number[] = [];
    for (let i = 0; i < 5; i++) {
      await press(/^Playback speed /);
      rates.push(native.rate.mock.calls.at(-1)?.[0] as number);
    }
    expect(rates).toEqual([1.25, 1.5, 2, 0.75, 1]);
    await press(/^Playback speed /);
    expect(screen.getByRole("button", { name: "Playback speed 1.25×" })).toBeTruthy();
    native.rate.mockClear();
    await startPlayback(view);
    expect(native.rate).toHaveBeenCalledWith(1.25);
  });

  it("[C2] the progress bar is an adjustable control for screen readers", async () => {
    const view = render(<App />);
    await startPlayback(view, 30);
    const slider = screen.getByRole("slider", { name: "Audio position: Holstentor" });
    await act(async () => fireEvent.keyDown(slider, { key: "ArrowRight" })); expect(native.seek).toHaveBeenLastCalledWith(45);
    await act(async () => fireEvent.keyDown(slider, { key: "ArrowLeft" })); expect(native.seek).toHaveBeenLastCalledWith(15);
  });

  it("[C2] every control has an accessible name", () => {
    render(<App />);
    for (const name of ["Back 15 seconds", "Forward 15 seconds", "Playback speed 1×"]) expect(screen.getByRole("button", { name })).toBeTruthy();
    expect(screen.getByRole("slider", { name: "Audio position: Holstentor" })).toBeTruthy();
  });

  it("[C2] resumes from the saved position when the narration is loaded", async () => {
    native.resumeAt = 42;
    render(<App />);
    await act(async () => fireEvent.click(screen.getByText("Play")));
    expect(native.seek).toHaveBeenCalledWith(42);
    expect(native.seek.mock.invocationCallOrder[0]).toBeLessThan(native.play.mock.invocationCallOrder[0]!);
  });

  it("[C2] saves the position on pause and forgets it once the narration ends", async () => {
    const view = render(<App />);
    await startPlayback(view, 20);
    native.status = { ...native.status, playing: false, currentTime: 33 }; view.rerender(<App />);
    expect(native.save).toHaveBeenLastCalledWith(SRC, 33, 100);
    native.status = { ...native.status, currentTime: 100 }; view.rerender(<App />);
    expect(native.save).toHaveBeenLastCalledWith(SRC, 0, 100);
  });
});

describe("[C2] persistent mini-player", () => {
  it("stays hidden before playback and while the place screen shows the full player", async () => {
    const view = render(<App />);
    expect(screen.queryByRole("button", { name: "Stop audio" })).toBeNull();
    await startPlayback(view, 10);
    expect(screen.queryByRole("button", { name: "Stop audio" })).toBeNull();
  });

  it("keeps narration playing after leaving the place screen and controls it from any screen", async () => {
    const view = render(<App />);
    await startPlayback(view, 10);
    view.rerender(<App place={false} />);
    expect(native.pause).not.toHaveBeenCalled();
    expect(screen.getByText("Holstentor")).toBeTruthy();
    expect(screen.getByText("0:10 / 1:40")).toBeTruthy();
    await press("Pause: Holstentor");
    expect(native.pause).toHaveBeenCalledTimes(1);
    native.status = { ...native.status, playing: false }; view.rerender(<App place={false} />);
    await press("Play: Holstentor");
    expect(native.play).toHaveBeenCalledTimes(2);
    expect(native.replace).toHaveBeenCalledTimes(1);
    await press("Back 15 seconds");
    expect(native.seek).toHaveBeenLastCalledWith(0);
  });

  it("pauses when headphones are unplugged and stops listening once narration is closed", async () => {
    const view = render(<App />);
    expect(native.unplug).toBeUndefined();
    await startPlayback(view, 10);
    view.rerender(<App place={false} />);
    act(() => native.unplug?.());
    expect(native.pause).toHaveBeenCalledTimes(1);
    expect(native.clearLock).not.toHaveBeenCalled();
    await press("Stop audio");
    expect(native.unplug).toBeUndefined();
  });

  it("opens the place again from the mini-player", async () => {
    const view = render(<App />);
    await startPlayback(view);
    view.rerender(<App place={false} />);
    await press("Open audio guide: Holstentor");
    expect(native.push).toHaveBeenCalledWith(HREF);
  });

  it("stops narration, clears lock-screen controls and hides when closed", async () => {
    const view = render(<App />);
    await startPlayback(view, 50);
    view.rerender(<App place={false} />);
    await press("Stop audio");
    expect(native.pause).toHaveBeenCalled();
    expect(native.clearLock).toHaveBeenCalledTimes(1);
    expect(native.save).toHaveBeenCalledWith(SRC, 50, 100);
    expect(screen.queryByRole("button", { name: "Stop audio" })).toBeNull();
  });
});
