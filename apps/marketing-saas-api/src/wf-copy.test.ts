import { expect, it, vi } from "vitest";
import { createPackProvider } from "./pack.provider";
import { assemblePack, type PackInput } from "./pack.contract";
import { applyCopywritingV2 } from "./copywriting-v2";
import { assessThemes } from "./sufficiency";
import { confirmedContactChannels, hasUnsupportedContact } from "./copy-contact";
import cases from "../evals/wf-copy-cases.json";

vi.mock("server-only", () => ({}));

it("uses specific hooks, supported contact and post-based plans across WF01–WF03", async () => {
  const distinct = new Set<string>();
  for (const fixture of cases.slice(0, 3)) {
    const input = fixture as PackInput;
    expect(assessThemes(input.facts).ready).toBe(true);
    const { selection } = await createPackProvider(true).generate(input);
    const pack = assemblePack(selection, input, true);
    expect(pack.posts.map(post => post.factIds[0])).toEqual(["F1", "F2", "F3"]);
    const expectedChannel = fixture.id === "WF02" ? "Kontaktformular" : "E-Mail";
    expect(pack.cta).toContain(expectedChannel);
    for (const [index, post] of pack.posts.entries()) {
      const terms = {
        WF01: [/Büro/, /Büro/, /Bürofläche/],
        WF02: [/Notizheft/, /Sortiment/, /Artikelname/],
        WF03: [/schulung/i, /schulung/i, /Teilnehmenden/],
      };
      expect(post.text).toMatch(terms[fixture.id as keyof typeof terms][index]);
      expect(post.text).not.toMatch(/Dienstleister|Schreib uns eine Nachricht|Demo-Modus/);
      expect(post.text.match(new RegExp(expectedChannel, "giu"))).toHaveLength(1);
      const [heading, opening] = post.text.split("\n\n");
      expect(heading.replace(/[.?!]$/, "")).not.toBe(opening.replace(/[.?!]$/, ""));
      expect(heading).not.toMatch(/^So fragst|für die Anfrage$/u);
      expect(post.text).not.toMatch(/Zugeordnete Angaben|Faktenreferenzen|https?:|@/iu);
      expect(pack.days[index].factIds).toEqual(post.factIds);
      expect(pack.days[index].task).toContain(`Beitrag ${index + 1}`);
      distinct.add(pack.hooks[index]);
    }
    expect(new Set(pack.posts.map(post => post.text.split("\n\n").at(-1))).size).toBe(3);
    expect(pack.days[4].task).not.toContain("bestätigter Kontaktweg");
    expect(pack.days[4].task).toContain("erreichen");
    if (fixture.id === "WF03") expect(pack.posts[2].text).toContain("Bitte halten Sie");
  }
  expect(distinct.size).toBe(9);
});

it("keeps WF04 blocked and refuses ambiguous or unsupported contact routes", () => {
  expect(assessThemes(cases[3].facts)).toMatchObject({
    ready: false, reason: "missing_themes",
    questions: ["Wie können Interessierte bei dir anfragen?", "Was solltest du vor einer Anfrage von Interessierten wissen?"],
  });
  expect(confirmedContactChannels([
    { ...cases[0].facts[1] },
    { id: "denial", statement: "Keine Anfragen per E-Mail.", sourceUrls: [] },
  ])).toEqual([]);
  expect(hasUnsupportedContact("Senden Sie uns Ihre Anfrage per E-Mail.", [])).toBe(true);
  expect(hasUnsupportedContact("Senden Sie uns Ihre Anfrage per E-Mail.", ["email"])).toBe(false);
  expect(hasUnsupportedContact("Schreib uns an info@example.test.", ["email"])).toBe(true);
});

it("validates contact on the Copywriting V2 path without replacing model text", async () => {
  const input = cases[1] as PackInput;
  const { selection } = await createPackProvider(true).generate(input);
  const pack = assemblePack(selection, input);
  const copy = { schemaVersion: 2, posts: input.facts.map(({ id, statement }, index) => ({
    hook: ["Linierte Notizhefte im Onlineshop", "Fragen zum Sortiment?", "Den Artikelnamen bereithalten"][index],
    caption: statement,
    cta: index === 1 ? "Nenne dabei, worum es geht." : "Nutze für Fragen unser Kontaktformular.",
    factIds: [id],
  })) };
  const ids = input.facts.map(fact => fact.id);
  expect(applyCopywritingV2(pack, copy, ids).posts[0].text).toBe(
    [copy.posts[0].hook, copy.posts[0].caption, copy.posts[0].cta].join("\n\n"),
  );
  copy.posts[0].cta = "Schreib uns per E-Mail.";
  expect(() => applyCopywritingV2(pack, copy, ids)).toThrow("COPYWRITING_UNSUPPORTED_CONTACT");
});
