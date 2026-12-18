import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PublicCitySnapshot } from "@/lib/content/publicRepository.server";
import { LISTEN_HEADERS, renderListenPage } from "@/lib/listen/listenPage";
import { LISTEN_SCRIPT } from "@/lib/listen/listenScript";
import { readAcceptLanguage, resolveListenStop } from "@/lib/listen/listenStop";

const partner = { slug: "museum", type: "museum" as const, name: "Museum <b>", logo: { url: "/api/media/logo" } };
const snapshot = {
  city: { slug: "lubeck", content: { en: { name: "Lübeck" } } },
  places: [
    {
      slug: "hall", audio: { en: "/a/en.mp3", de: "/a/de.mp3" },
      content: { en: { name: "Hall \"1\"", shortDescription: "Short <script>" }, de: { name: "Halle" }, ar: { name: "القاعة" } },
    },
    { slug: "silent", content: { ar: { name: "صامت" } } },
    { slug: "other", audio: { en: "/a/o.mp3" }, content: { en: { name: "Other" } } },
  ],
  tours: [{ slug: "foreign", stops: [{ placeSlug: "hall" }] }, { slug: "walk", stops: [{ placeSlug: "hall" }] }],
  media: { city: [], tours: {}, places: { hall: [{ kind: "audio", url: "/a/en.mp3", durationSeconds: 90 }] } },
  partners: { places: { hall: partner, silent: partner }, tours: { walk: partner }, freePlaces: ["hall", "other"] },
} as unknown as PublicCitySnapshot;

describe("resolveListenStop", () => {
  it("picks exact-locale audio: chosen language, then the phone, then English", () => {
    const locale = (lang?: string, acceptLanguage?: string) => resolveListenStop(snapshot, "hall", { lang, acceptLanguage })?.locale;
    expect(locale("de", "en")).toBe("de");
    expect(locale(undefined, "ar, de-AT;q=0.8, en;q=0.5")).toBe("de");
    expect(locale("ar")).toBe("en");
    expect(locale("constructor", "xx")).toBe("en");
    expect(resolveListenStop(snapshot, "hall", { lang: "de" })?.audio).toEqual({ url: "/a/de.mp3" });
    expect(resolveListenStop(snapshot, "hall", { lang: "en" })).toMatchObject({ audio: { url: "/a/en.mp3", durationSeconds: 90 }, tourSlug: "walk" });
  });

  it("shows text without audio, and nothing for places that are not the partner's", () => {
    expect(resolveListenStop(snapshot, "silent", { acceptLanguage: "ar" })).toMatchObject({ locale: "ar", audioLocales: [] });
    expect(resolveListenStop(snapshot, "silent", {})?.audio).toBeUndefined();
    expect(resolveListenStop(snapshot, "other", {})).toBeUndefined();
    expect(resolveListenStop(snapshot, "missing", {})).toBeUndefined();
    expect(resolveListenStop({ ...snapshot, partners: undefined }, "hall", {})).toBeUndefined();
  });

  it("reads the phone languages by preference", () => {
    expect(readAcceptLanguage("en;q=0.5, de-DE, xx, sv;q=0")).toEqual(["de", "en"]);
    expect(readAcceptLanguage(null)).toEqual([]);
  });
});

describe("renderListenPage", () => {
  const html = renderListenPage(resolveListenStop(snapshot, "hall", { lang: "en" })!, { showLogo: true });

  it("is tiny, escaped and loads nothing before the visitor plays", () => {
    expect(Buffer.byteLength(html)).toBeLessThan(20_000);
    expect(html).toContain("Short &#60;script&#62;");
    expect(html).not.toContain("<b>");
    expect(html).toContain('preload="none"');
    expect(html).not.toMatch(/<script[^>]+src=|<link rel="stylesheet"/);
    expect(html).toContain('href="/open/lubeck/walk?intent=tour&#38;utm_source=qr_web&#38;app=1"');
    expect(html).toContain('href="?lang=de"');
  });

  it("allows only its own inline code", () => {
    const script = /<script>([\s\S]*)<\/script>/.exec(html)![1]!;
    const style = /<style>([\s\S]*)<\/style>/.exec(html)![1]!;
    for (const code of [script, style]) {
      expect(LISTEN_HEADERS["Content-Security-Policy"]).toContain(createHash("sha256").update(code).digest("base64"));
    }
    expect(LISTEN_HEADERS["Content-Security-Policy"]).not.toContain("unsafe-inline");
  });

  it.each([["en", "/privacy", "/imprint"], ["de", "/datenschutz", "/impressum"]])("links the %s legal pages", (lang, privacy, imprint) => {
    const page = renderListenPage(resolveListenStop(snapshot, "hall", { lang })!, { showLogo: false });
    expect(page).toContain(`<a href="${privacy}">`);
    expect(page).toContain(`<a href="${imprint}">`);
  });

  it("writes Arabic right to left and says when there is no audio", () => {
    const silent = renderListenPage(resolveListenStop(snapshot, "silent", { lang: "ar" })!, { showLogo: false });
    expect(silent).toContain('<html lang="ar" dir="rtl">');
    expect(silent).toContain("لا يوجد صوت");
    expect(silent).not.toMatch(/<audio|<img/);
  });
});

describe("listening page script", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("counts a scan once and a play once, and drives the player", () => {
    const html = renderListenPage(resolveListenStop(snapshot, "hall", { lang: "en" })!, { showLogo: false });
    const page = new DOMParser().parseFromString(html, "text/html");
    document.body.innerHTML = page.body.innerHTML;
    Object.assign(document.body.dataset, page.body.dataset);
    window.history.replaceState(null, "", "/listen/lubeck/hall?scan=1&lang=en");
    const fetchMock = vi.fn((url: string, init: RequestInit) => Promise.resolve({ url, init }));
    vi.stubGlobal("fetch", fetchMock);
    const events = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init.body)));

    const audio = document.querySelector("audio")!;
    let paused = true;
    Object.defineProperty(audio, "paused", { get: () => paused });
    audio.play = async () => { paused = false; audio.dispatchEvent(new Event("play")); audio.dispatchEvent(new Event("playing")); };
    audio.pause = () => { paused = true; audio.dispatchEvent(new Event("pause")); };
    new Function(LISTEN_SCRIPT)();

    expect(window.location.search).toBe("?lang=en");
    expect(events()).toEqual([{ city: "lubeck", place: "hall", locale: "en", event: "scan" }]);
    const click = (id: string) => document.getElementById(id)!.click();
    const play = document.getElementById("play")!;
    click("play");
    expect(play.getAttribute("aria-label")).toBe("Pause");
    click("play");
    expect(play.getAttribute("aria-label")).toBe("Play");
    click("play");
    expect(events().map(({ event }) => event)).toEqual(["scan", "play"]);

    audio.dispatchEvent(new Event("ended")); audio.dispatchEvent(new Event("ended"));
    expect(events().map(({ event }) => event)).toEqual(["scan", "play", "complete"]);

    click("forward");
    expect(audio.currentTime).toBe(15);
    expect(document.getElementById("time")!.textContent).toBe("0:15 / 1:30");
    click("back"); click("back");
    expect(audio.currentTime).toBe(0);
    click("speed");
    expect(audio.playbackRate).toBe(1.25);
    expect(document.getElementById("speed")!.getAttribute("aria-label")).toBe("Playback speed 1.25×");
    audio.dispatchEvent(new Event("error"));
    expect(document.getElementById("status")!.textContent).toBe("Audio is currently unavailable.");
  });
});
