import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }));
vi.mock("@/lib/blog/publicBlog.server", () => ({ listPublishedPosts: async () => [] }));
vi.mock("@/lib/content/publicRepository.server", () => ({
  getPublicCitySnapshot: async () => { throw new Error("no city content in this test"); },
}));
// These tests cover the finished German pages; the hidden state is tested in legalPages.test.ts.
vi.mock("@/lib/germanLegalRelease", () => ({ GERMAN_LEGAL_PAGES_PUBLISHED: true }));
vi.mock("@/components/AnalyticsConsentControl", () => ({ AnalyticsConsentPreferences: () => <div>Analytics preferences</div> }));
import PrivacyPage, { generateMetadata as privacyMetadata } from "@/app/privacy/page";
import TermsPage, { generateMetadata as termsMetadata } from "@/app/terms/page";
import ImprintPage, { generateMetadata as imprintMetadata } from "@/app/imprint/page";
import DatenschutzPage, { generateMetadata as datenschutzMetadata } from "@/app/datenschutz/page";
import AgbPage, { generateMetadata as agbMetadata } from "@/app/agb/page";
import ImpressumPage, { generateMetadata as impressumMetadata } from "@/app/impressum/page";
import HilfePage from "@/app/hilfe/page";
import SupportPage from "@/app/support/page";
import sitemap from "@/app/sitemap";

const identity = {
  CITYWALK_LEGAL_PUBLICATION_APPROVED: "1",
  CITYWALK_LEGAL_ENTITY_TYPE: "individual",
  CITYWALK_LEGAL_OPERATOR_NAME: "Synthetic Public Operator",
  CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS: "Synthetic Street 1",
  CITYWALK_LEGAL_OPERATOR_POSTAL_CITY: "12345 Synthetic City",
  CITYWALK_LEGAL_OPERATOR_COUNTRY: "Germany",
};
const english = {
  pending: "Legal publication approval is pending.", incomplete: "configuration is incomplete", navigation: "Legal navigation",
  links: [["Privacy", "/privacy"], ["Terms", "/terms"], ["Imprint", "/imprint"], ["Account deletion", "/account-deletion"], ["Support", "/support"]],
};
const german = {
  pending: "Die Freigabe zur Veröffentlichung steht noch aus.", incomplete: "noch nicht vollständig", navigation: "Rechtliche Navigation",
  links: [["Datenschutz", "/datenschutz"], ["AGB", "/agb"], ["Impressum", "/impressum"], ["Konto löschen (Englisch)", "/account-deletion"], ["Hilfe", "/hilfe"]],
};
const pages = [
  { path: "/privacy", page: PrivacyPage, metadata: privacyMetadata, heading: "Privacy notice", copy: english, en: "/privacy", de: "/datenschutz" },
  { path: "/terms", page: TermsPage, metadata: termsMetadata, heading: "Terms of use", copy: english, en: "/terms", de: "/agb" },
  { path: "/imprint", page: ImprintPage, metadata: imprintMetadata, heading: "Imprint", copy: english, en: "/imprint", de: "/impressum" },
  { path: "/datenschutz", page: DatenschutzPage, metadata: datenschutzMetadata, heading: "Datenschutzhinweise", copy: german, en: "/privacy", de: "/datenschutz" },
  { path: "/agb", page: AgbPage, metadata: agbMetadata, heading: "Nutzungsbedingungen (AGB)", copy: german, en: "/terms", de: "/agb" },
  { path: "/impressum", page: ImpressumPage, metadata: impressumMetadata, heading: "Impressum", copy: german, en: "/imprint", de: "/impressum" },
];

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe.each(pages)("$path public legal route", ({ path, page, metadata, heading, copy, en, de }) => {
  it.each(["", "0", "true"])("withholds identity and legal body when approval is %j", async approval => {
    for (const [key, value] of Object.entries(identity)) vi.stubEnv(key, value);
    vi.stubEnv("CITYWALK_LEGAL_PUBLICATION_APPROVED", approval);
    vi.stubEnv("CITYWALK_LEGAL_REPRESENTATIVE", "Synthetic Representative");
    vi.stubEnv("CITYWALK_LEGAL_REGISTER_NAME", "Synthetic Register");
    vi.stubEnv("CITYWALK_LEGAL_REGISTER_NUMBER", "Synthetic Registration 123");
    vi.stubEnv("CITYWALK_LEGAL_VAT_ID", "Synthetic VAT 123");
    const element = await page();
    const html = renderToStaticMarkup(element);
    render(element);
    expect(screen.getByRole("note").textContent).toContain(copy.pending);
    expect(screen.getByRole("note").textContent).not.toMatch(/incomplete|missing/i);
    expect(html).not.toContain("Synthetic");
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect((await metadata()).robots).toEqual({ index: false, follow: false });
    expect((await sitemap()).some(item => item.url.endsWith(path))).toBe(false);
  });

  it("keeps incomplete identity private even with approval enabled", async () => {
    for (const [key, value] of Object.entries(identity)) vi.stubEnv(key, value);
    vi.stubEnv("CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS", "");
    const element = await page();
    expect(renderToStaticMarkup(element)).not.toContain("Synthetic");
    render(element);
    expect(screen.getByRole("note").textContent).toContain(copy.incomplete);
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect((await metadata()).robots).toEqual({ index: false, follow: false });
    expect((await sitemap()).some(item => item.url.endsWith(path))).toBe(false);
  });

  it("renders an explicit noindex launch blocker without identity", async () => {
    for (const key of Object.keys(identity)) vi.stubEnv(key, "");
    render(await page());
    expect(screen.getByRole("heading", { level: 1, name: heading })).toBeDefined();
    expect(screen.getByRole("note").textContent).toContain(copy.incomplete);
    expect((await metadata()).robots).toEqual({ index: false, follow: false });
    expect((await sitemap()).some(item => item.url.endsWith(path))).toBe(false);
  });

  it("uses runtime identity and exposes metadata and accessible navigation", async () => {
    for (const [key, value] of Object.entries(identity)) vi.stubEnv(key, value);
    render(await page());
    expect(screen.queryByRole("note")).toBeNull();
    expect(screen.getByText(identity.CITYWALK_LEGAL_OPERATOR_NAME)).toBeDefined();
    expect(screen.getByRole("navigation", { name: copy.navigation })).toBeDefined();
    for (const [name, href] of copy.links) {
      expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
    }
    const result = await metadata();
    const origin = "https://getcitywalk.com";
    expect(result.alternates).toEqual({
      canonical: origin + path,
      languages: { en: origin + en, de: origin + de, "x-default": origin + en },
    });
    const language = screen.getByRole("link", { name: path === de ? "English" : "Deutsch" });
    expect(language.getAttribute("href")).toBe(path === de ? en : de);
    expect(result.robots).toEqual({ index: true, follow: true });
    expect((await sitemap()).some(item => item.url.endsWith(path))).toBe(true);
  });
});

it("keeps the approved native-only purchase policy in public Terms", async () => {
  for (const [key, value] of Object.entries(identity)) vi.stubEnv(key, value);
  render(await TermsPage());
  expect(screen.getByText(/through supported native iOS and Android apps/i)).toBeDefined();
  expect(screen.getByText(/There is no website checkout for City Passes or subscriptions/i)).toBeDefined();
  expect(screen.queryByText(/28-day launch access/i)).toBeNull();
  expect(screen.queryByText(/Stripe/i)).toBeNull();
});

describe("/imprint phone contact", () => {
  it("shows a tel: link labelled Phone when CITYWALK_LEGAL_PHONE is set", async () => {
    for (const [key, value] of Object.entries(identity)) vi.stubEnv(key, value);
    vi.stubEnv("CITYWALK_LEGAL_PHONE", "+49 451 0000000");
    render(await ImprintPage());
    const link = screen.getByRole("link", { name: "+49 451 0000000" });
    expect(link.getAttribute("href")).toBe("tel:+494510000000");
    expect(link.parentElement?.textContent).toBe("Phone: +49 451 0000000");
  });

  it("keeps the email-only contact when CITYWALK_LEGAL_PHONE is unset", async () => {
    for (const [key, value] of Object.entries(identity)) vi.stubEnv(key, value);
    vi.stubEnv("CITYWALK_LEGAL_PHONE", "");
    const element = await ImprintPage();
    const html = renderToStaticMarkup(element);
    render(element);
    expect(screen.getByRole("link", { name: "support@getcitywalk.com" })).toBeDefined();
    expect(html).not.toContain("Phone");
    expect(html).not.toContain("tel:");
  });

  it("withholds the phone number until publication is approved", async () => {
    for (const [key, value] of Object.entries(identity)) vi.stubEnv(key, value);
    vi.stubEnv("CITYWALK_LEGAL_PUBLICATION_APPROVED", "0");
    vi.stubEnv("CITYWALK_LEGAL_PHONE", "+49 451 0000000");
    const html = renderToStaticMarkup(await ImprintPage());
    expect(html).not.toContain("0000000");
    expect(html).not.toContain("tel:");
  });
});

describe("German versions (#494)", () => {
  it.each([
    ["privacy", PrivacyPage, DatenschutzPage],
    ["terms", TermsPage, AgbPage],
    ["imprint", ImprintPage, ImpressumPage],
    ["support", async () => SupportPage(), async () => HilfePage()],
  ])("has the same structure as the English %s page", async (_name, englishPage, germanPage) => {
    for (const [key, value] of Object.entries(identity)) vi.stubEnv(key, value);
    vi.stubEnv("CITYWALK_LEGAL_PHONE", "+49 451 0000000");
    const shape = (html: string) => ["h1", "h2", "h3", "li", "p"].map((tag) => html.split(`<${tag}`).length - 1);
    const germanHtml = renderToStaticMarkup(await germanPage());
    expect(shape(germanHtml)).toEqual(shape(renderToStaticMarkup(await englishPage())));
    expect(germanHtml).toContain('lang="de"');
  });

  it("names the phone number and the country in German", async () => {
    for (const [key, value] of Object.entries(identity)) vi.stubEnv(key, value);
    vi.stubEnv("CITYWALK_LEGAL_PHONE", "+49 451 0000000");
    const html = renderToStaticMarkup(await ImpressumPage());
    expect(html).toContain("Telefon: ");
    expect(html).toContain("Deutschland");
    expect(html).not.toContain("Germany");
  });

  it.each([[PrivacyPage, "48 hours"], [DatenschutzPage, "48 Stunden"]])("explains the partner totals and the abuse hash", async (page, retention) => {
    for (const [key, value] of Object.entries(identity)) vi.stubEnv(key, value);
    expect(renderToStaticMarkup(await page())).toContain(retention);
  });
});
