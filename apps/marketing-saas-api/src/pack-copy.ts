/** Only describe an excerpt as current when it matches the boundary of the saved post.
 * Older offline packs used literal paragraph separators. Treat those as boundaries
 * for comparison only and preserve the original post bytes. */
export function matchesPostCopy(text: string, hook: string, cta: string) {
  const paragraphs = text.replaceAll("\\n\\n", "\n\n").replaceAll("\r\n", "\n")
    .trim().split(/\n[ \t]*\n/);
  return {
    hook: paragraphs.length > 1 && paragraphs[0].trim() === hook.trim(),
    cta: paragraphs.length > 1 && paragraphs.at(-1)?.trim() === cta.trim(),
  };
}
