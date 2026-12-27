import { existsSync } from "node:fs";

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }));
vi.mock("next/font/google", () => ({ Plus_Jakarta_Sans: () => ({ className: "jakarta" }) }));

import EnglishHomePage, { metadata as englishHomeMetadata } from "@/app/en/page";
import MuseumsHotelsPage, { metadata as englishPartnerMetadata } from "@/app/en/museums-hotels/page";
import HomePage, { metadata as homeMetadata } from "@/app/page";
import MuseenHotelsPage, { metadata as partnerMetadata } from "@/app/museen-hotels/page";
import { PARTNER_HOME_COPY } from "@/components/partner-home/partnerHomeCopy";
import { HOME_PHOTO_CREDITS } from "@/components/traveler-home/photoCredits";
import { TRAVELER_HOME_COPY } from "@/components/traveler-home/travelerHomeCopy";
import { HOLSTENTOR_SAMPLES } from "@/lib/homePages";
import { isPublicWebPath } from "@/lib/webSurface";

const hrefs = () => [...document.querySelectorAll("a[href]")].map((link) => link.getAttribute("href")!);

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("page for museums and hotels (#491)", () => {
  it.each([
    ["de", MuseenHotelsPage, "Demo vereinbaren"],
    ["en", MuseumsHotelsPage, "Book a demo"],
  ] as const)("renders the approved %s page", (locale, Page, cta) => {
    render(<Page />);
    expect(document.querySelector("#top")!.getAttribute("lang")).toBe(locale);
    expect(screen.getAllByRole("heading", { level: 1 }).map((node) => node.textContent)).toEqual([PARTNER_HOME_COPY[locale].title]);
    const links = screen.getAllByRole("link", { name: cta });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link.getAttribute("href")).toBe("mailto:support@getcitywalk.com?subject=CITYWALK%20Demo");
  });

  it("labels the sample report and adds it up", () => {
    render(<MuseenHotelsPage />);
    const table = screen.getByRole("table", { name: "Beispieldaten, kein echter Partner" });
    expect(within(table).getAllByRole("row").at(-1)!.textContent).toBe("Gesamt17111077");
  });

  it.each([
    ["de", MuseenHotelsPage, ["459 €", "1.490 €", "ab 4.900 €"], "Angebot anfragen", "CITYWALK%20Angebot"],
    ["en", MuseumsHotelsPage, ["€459", "€1,490", "from €4,900"], "Request an offer", "CITYWALK%20Offer"],
  ] as const)("shows the three %s plans with their yearly price", (_locale, Page, prices, cta, subject) => {
    render(<Page />);
    const section = document.querySelector("#preise")!;
    expect([...section.querySelectorAll("strong")].map((node) => node.textContent)).toEqual(prices);
    expect(section.textContent).toContain(PARTNER_HOME_COPY[_locale].pricing.plans[0].monthly);
    expect(section.textContent).toMatch(/45[.,]90/);
    expect(within(section as HTMLElement).getAllByRole("link", { name: cta }).map((link) => link.getAttribute("href"))).toEqual(
      ["Start", "Plus", "Institution"].map((plan) => `mailto:support@getcitywalk.com?subject=${subject}%20${plan}`),
    );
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
    render(<MuseenHotelsPage />);
    const audio = () => document.querySelector("audio")!;
    expect(audio().getAttribute("src")).toBe(HOLSTENTOR_SAMPLES.de);
    expect(audio().getAttribute("preload")).toBe("none");
    for (const [name, locale] of [["English", "en"], ["Français", "fr"], ["Deutsch", "de"]] as const) {
      const button = screen.getByRole("button", { name });
      fireEvent.click(button);
      expect(button.getAttribute("aria-pressed")).toBe("true");
      const src = HOLSTENTOR_SAMPLES[locale];
      expect(audio().getAttribute("src")).toBe(src);
      expect(existsSync(`public${src}`)).toBe(true);
      expect(audio().previousElementSibling!.getAttribute("lang")).toBe(locale);
    }
  });

  it("says so when the recording does not play", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(new DOMException("blocked", "NotSupportedError"));
    render(<MuseenHotelsPage />);
    fireEvent.click(screen.getByRole("button", { name: "Abspielen" }));
    expect(await screen.findByText("Die Aufnahme lässt sich gerade nicht abspielen.")).toBeTruthy();
  });
});

describe("homepage for travelers", () => {
  it.each([["de", HomePage], ["en", EnglishHomePage]] as const)("renders the %s page with existing files", async (locale, Page) => {
    const { container } = render(await Page());
    expect(container.querySelector("#top")!.getAttribute("lang")).toBe(locale);
    expect(screen.getAllByRole("heading", { level: 1 }).map((node) => node.textContent)).toEqual([TRAVELER_HOME_COPY[locale].title]);
    expect(container.querySelector("audio")!.getAttribute("src")).toBe(HOLSTENTOR_SAMPLES[locale]);
    expect(container.textContent).toMatch(/KI-Stimme|AI voice/);
    const files = [...container.querySelectorAll("[src], source")].map((node) => node.getAttribute("src") ?? node.getAttribute("srcset")!);
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) expect(existsSync(`public${file}`), file).toBe(true);
  });

  it("shows only cities from the launch configuration, with their real status", async () => {
    render(await HomePage());
    const tabs = within(screen.getByRole("group", { name: "Stadt auswählen" })).getAllByRole("button");
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      "RegensburgKommt bald", "LübeckJetzt verfügbar", "BremenKommt bald", "HeidelbergKommt bald", "NürnbergKommt bald",
    ]);
    expect(document.body.textContent).not.toMatch(/Hamburg|Düsseldorf/);
  });

  it("loads a city photo when the city is chosen", async () => {
    const { container } = render(await HomePage());
    const photos = () => [...container.querySelectorAll("picture")].map((node) => [node.querySelector("img")!.getAttribute("src"), node.dataset.active]);
    expect(photos()).toEqual([["/images/home/regensburg-1800.webp", "true"]]);
    const bremen = screen.getByRole("button", { name: /Bremen/ });
    fireEvent.click(bremen);
    expect(bremen.getAttribute("aria-pressed")).toBe("true");
    expect(photos()).toEqual([["/images/home/regensburg-1800.webp", "false"], ["/images/home/bremen-1800.webp", "true"]]);
    for (const city of ["lubeck", "regensburg", "bremen", "heidelberg", "nuernberg"]) {
      for (const width of [900, 1800]) expect(existsSync(`public/images/home/${city}-${width}.webp`)).toBe(true);
    }
  });

  it("credits every photo with its source", async () => {
    render(await EnglishHomePage());
    for (const { photo, source, license } of HOME_PHOTO_CREDITS) {
      expect(screen.getByRole("link", { name: photo }).getAttribute("href")).toBe(source);
      if (license) expect(hrefs()).toContain(license.url);
    }
  });

  it("has the same content in both languages", () => {
    const keys = (value: unknown): unknown => value && typeof value === "object"
      ? Object.entries(value).map(([key, item]) => [key, keys(item)]) : typeof value;
    expect(keys(TRAVELER_HOME_COPY.en)).toEqual(keys(TRAVELER_HOME_COPY.de));
  });

  it.each([["de", HomePage, "bald (im|bei)"], ["en", EnglishHomePage, "coming soon to"]] as const)(
    "shows %s store links only for approved listings",
    async (_locale, Page, soon) => {
      vi.stubEnv("CITYWALK_STORE_LINKS_APPROVED", "");
      render(await Page());
      expect(hrefs().filter((href) => /apps\.apple|play\.google/.test(href))).toEqual([]);
      expect(screen.getAllByText(new RegExp(soon))).toHaveLength(2);
      cleanup();

      vi.stubEnv("CITYWALK_STORE_LINKS_APPROVED", "true");
      vi.stubEnv("CITYWALK_IOS_APP_STORE_URL", "https://apps.apple.com/de/app/citywalk/id1234567890");
      vi.stubEnv("CITYWALK_ANDROID_PLAY_STORE_URL", "");
      render(await Page());
      expect(hrefs().filter((href) => /apps\.apple|play\.google/.test(href))).toEqual(["https://apps.apple.com/de/app/citywalk/id1234567890"]);
      expect(screen.getAllByText(new RegExp(soon))).toHaveLength(1);
    },
  );
});

describe("links and languages", () => {
  it.each([
    ["/", HomePage, "/en", "/museen-hotels"],
    ["/en", EnglishHomePage, "/", "/en/museums-hotels"],
    ["/museen-hotels", MuseenHotelsPage, "/en/museums-hotels", "/"],
    ["/en/museums-hotels", MuseumsHotelsPage, "/museen-hotels", "/en"],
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
    const home = { de: "https://getcitywalk.com/", en: "https://getcitywalk.com/en", "x-default": "https://getcitywalk.com/en" };
    expect(homeMetadata.alternates).toEqual({ canonical: home.de, languages: home });
    expect(englishHomeMetadata.alternates).toEqual({ canonical: home.en, languages: home });
    const partner = { de: "https://getcitywalk.com/museen-hotels", en: "https://getcitywalk.com/en/museums-hotels", "x-default": "https://getcitywalk.com/museen-hotels" };
    expect(partnerMetadata.alternates).toEqual({ canonical: partner.de, languages: partner });
    expect(englishPartnerMetadata.alternates).toEqual({ canonical: partner.en, languages: partner });
  });
});
