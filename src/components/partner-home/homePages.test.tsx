import { existsSync } from "node:fs";

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }));
vi.mock("next/font/google", () => ({ Plus_Jakarta_Sans: () => ({ className: "jakarta" }) }));

import EnglishHomePage, { metadata as englishMetadata } from "@/app/en/page";
import TravelersPage, { metadata as travelersMetadata } from "@/app/en/travelers/page";
import HomePage from "@/app/page";
import ReisendePage, { metadata as reisendeMetadata } from "@/app/reisende/page";
import { PARTNER_HOME_COPY } from "@/components/partner-home/partnerHomeCopy";
import { isPublicWebPath } from "@/lib/webSurface";

const hrefs = () => [...document.querySelectorAll("a[href]")].map((link) => link.getAttribute("href")!);

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("partner homepage (#491)", () => {
  it.each([
    ["de", HomePage, "Demo vereinbaren"],
    ["en", EnglishHomePage, "Book a demo"],
  ] as const)("renders the approved %s page", (locale, Page, cta) => {
    render(<Page />);
    expect(document.querySelector("#top")!.getAttribute("lang")).toBe(locale);
    expect(screen.getAllByRole("heading", { level: 1 }).map((node) => node.textContent)).toEqual([PARTNER_HOME_COPY[locale].title]);
    const links = screen.getAllByRole("link", { name: cta });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link.getAttribute("href")).toBe("mailto:support@getcitywalk.com?subject=CITYWALK%20Demo");
  });

  it("labels the sample report and adds it up", () => {
    render(<HomePage />);
    const table = screen.getByRole("table", { name: "Beispieldaten, kein echter Partner" });
    expect(within(table).getAllByRole("row").at(-1)!.textContent).toBe("Gesamt17111077");
  });

  it("has the same content in both languages", () => {
    const shape = (value: unknown): unknown => Array.isArray(value)
      ? value.map(shape)
      : value && typeof value === "object"
        ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shape(item)]))
        : typeof value;
    expect(shape(PARTNER_HOME_COPY.en)).toEqual(shape(PARTNER_HOME_COPY.de));
  });

  it("switches text and recording together and never mixes languages", () => {
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    render(<HomePage />);
    const audio = () => document.querySelector("audio")!;
    expect(audio().getAttribute("src")).toBe("/audio/holstentor-de.mp3");
    expect(audio().getAttribute("preload")).toBe("none");
    for (const [name, locale] of [["English", "en"], ["Français", "fr"], ["Deutsch", "de"]] as const) {
      const button = screen.getByRole("button", { name });
      fireEvent.click(button);
      expect(button.getAttribute("aria-pressed")).toBe("true");
      const src = `/audio/holstentor-${locale}.mp3`;
      expect(audio().getAttribute("src")).toBe(src);
      expect(existsSync(`public${src}`)).toBe(true);
      expect(audio().previousElementSibling!.getAttribute("lang")).toBe(locale);
    }
  });

  it("says so when the recording does not play", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(new DOMException("blocked", "NotSupportedError"));
    render(<HomePage />);
    fireEvent.click(screen.getByRole("button", { name: "Abspielen" }));
    expect(await screen.findByText("Die Aufnahme lässt sich gerade nicht abspielen.")).toBeTruthy();
  });
});

describe("traveler page (#492)", () => {
  it.each([["de", ReisendePage, "bald"], ["en", TravelersPage, "coming soon"]] as const)(
    "shows %s store links only for approved listings",
    async (_locale, Page, soon) => {
      vi.stubEnv("CITYWALK_STORE_LINKS_APPROVED", "");
      render(await Page());
      expect(hrefs().filter((href) => /apple|google/.test(href))).toEqual([]);
      expect(screen.getAllByText(new RegExp(soon))).toHaveLength(2);
      cleanup();

      vi.stubEnv("CITYWALK_STORE_LINKS_APPROVED", "true");
      vi.stubEnv("CITYWALK_IOS_APP_STORE_URL", "https://apps.apple.com/de/app/citywalk/id1234567890");
      vi.stubEnv("CITYWALK_ANDROID_PLAY_STORE_URL", "");
      render(await Page());
      expect(hrefs().filter((href) => /apple|google/.test(href))).toEqual(["https://apps.apple.com/de/app/citywalk/id1234567890"]);
      expect(screen.getAllByText(new RegExp(soon))).toHaveLength(1);
    },
  );
});

describe("links and languages", () => {
  it.each([
    ["/", HomePage, "/en", "/reisende"],
    ["/en", EnglishHomePage, "/", "/en/travelers"],
    ["/reisende", ReisendePage, "/en/travelers", "/"],
    ["/en/travelers", TravelersPage, "/reisende", "/en"],
  ] as const)("%s links only to pages that exist", async (_path, Page, otherLanguage, otherPage) => {
    render(await Page());
    for (const region of ["banner", "contentinfo"]) {
      const links = within(screen.getByRole(region)).getAllByRole("link").map((link) => link.getAttribute("href"));
      expect(links, region).toContain(otherPage);
    }
    expect(hrefs()).toContain(otherLanguage);
    for (const href of hrefs()) {
      if (href.startsWith("#")) expect(document.querySelector(href), href).not.toBeNull();
      else if (href.startsWith("/")) expect(isPublicWebPath(href), href).toBe(true);
    }
  });

  it("tells search engines about both languages", () => {
    expect(englishMetadata.alternates).toMatchObject({ canonical: "https://getcitywalk.com/en", languages: { de: "https://getcitywalk.com/" } });
    const languages = { de: "https://getcitywalk.com/reisende", en: "https://getcitywalk.com/en/travelers", "x-default": "https://getcitywalk.com/en/travelers" };
    expect(reisendeMetadata.alternates).toEqual({ canonical: languages.de, languages });
    expect(travelersMetadata.alternates).toEqual({ canonical: languages.en, languages });
  });
});
