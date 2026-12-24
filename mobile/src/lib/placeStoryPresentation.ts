/** Keep the authored overview and show the rest of a story that opens with that exact copy. */
export function placeStoryAfterOverview(overview: string, story?: string) {
  const text = story?.trim() ?? "";
  if (text === overview) return "";
  if (!overview || !text.startsWith(overview)) return text;
  const remainder = text.slice(overview.length);
  if (!/^\s/.test(remainder)) return text;
  if (!/[.!?…]$/u.test(overview) && !/^\s*\n\s*\n/.test(remainder)) return text;
  return remainder.trimStart();
}
