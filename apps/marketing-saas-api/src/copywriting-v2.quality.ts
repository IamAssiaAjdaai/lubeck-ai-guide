import { contactChannelPatterns } from "./copy-contact";
import type { CopywritingV2 } from "./pack.contract";

const normalize = (value: string): string =>
  value
    .normalize("NFKC")
    .toLocaleLowerCase("de-DE")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");

const genericFiller = new Set([
  "du möchtest mehr über das angebot erfahren",
  "du möchtest mehr erfahren",
  "ein klarer blick auf dein nächstes projekt",
  "was ist dir bei deinem dienstleister wichtig",
  "gut informiert entscheiden",
  "entdecke unsere lösungen",
  "was brauchst du für deinen nächsten schritt",
]);

export function assessCopywritingQuality(copy: CopywritingV2): string | null {
  if (copy.posts.length !== 3) return "COPYWRITING_POST_COUNT";

  const hooks = copy.posts.map(p => normalize(p.hook));
  const captions = copy.posts.map(p => normalize(p.caption));

  if (hooks.some(h => !h) || captions.some(c => !c))
    return "COPYWRITING_EMPTY_CONTENT";

  if (new Set(hooks).size !== 3)
    return "COPYWRITING_DUPLICATE_HOOK";

  if (new Set(captions).size !== 3)
    return "COPYWRITING_DUPLICATE_CONTENT";

  if (copy.posts.some(post => {
    const first = post.caption.split(/(?<=[.!?])\s+|\n/u)[0];
    return normalize(post.hook) === normalize(first);
  })) return "COPYWRITING_REPEATED_OPENING";

  if (copy.posts.some(post => Object.values(contactChannelPatterns).some(pattern => {
    const text = [post.hook, post.caption, post.cta].join("\n");
    return [...text.matchAll(new RegExp(pattern.source, pattern.flags + "g"))].length > 1;
  }))) return "COPYWRITING_REPEATED_CONTACT";

  if (copy.posts.some(p => [p.hook, p.caption, p.cta].some(text =>
    /synthetische redaktionsprüfung|demo-modus|mock-inhalt|platzhaltertext|zugeordnete angaben|faktenreferenzen/iu.test(text)
  ))) return "COPYWRITING_INTERNAL_COPY";

  if (copy.posts.some(p =>
    genericFiller.has(normalize(p.hook)) ||
    genericFiller.has(normalize(p.caption))
  ))
    return "COPYWRITING_GENERIC_FILLER";

  return null;
}
