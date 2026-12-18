/**
 * Large display titles must never break inside a word (#501, audit B-06):
 * German "Sehenswürdigkeiten" in a 36 pt serif is wider than a phone, and
 * iOS then splits it as "Sehenswürdigkeite / n". This shrinks the font just
 * enough for the longest word to fit, including the system text size.
 */
export function fitLongestWord(
  text: string,
  { availableWidth, fontSize, lineHeight, fontScale = 1, glyphWidth = 0.62 }: {
    availableWidth: number;
    fontSize: number;
    lineHeight: number;
    fontScale?: number;
    /** Average glyph width as a share of the font size; 0.62 is safe for bold serif. */
    glyphWidth?: number;
  },
): { fontSize: number; lineHeight: number } {
  const longest = Math.max(0, ...text.split(/\s+/).map(word => [...word].length));
  const scale = fontScale > 0 ? fontScale : 1;
  if (!longest || availableWidth <= 0) return { fontSize, lineHeight };
  const fitting = Math.floor(availableWidth / (longest * glyphWidth * scale));
  if (fitting >= fontSize) return { fontSize, lineHeight };
  // The system text size still multiplies this, so a low floor stays readable.
  const size = Math.max(8, fitting);
  return { fontSize: size, lineHeight: Math.round(size * (lineHeight / fontSize)) };
}
