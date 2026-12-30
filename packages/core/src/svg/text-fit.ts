/**
 * Conservative text measurement for SVG cards.
 *
 * Cards render as <img> with system fonts, so there is no canvas/DOM to
 * measure with. These estimates intentionally over-estimate average glyph
 * width (wide glyphs cost more) so fitted text stays inside its reserved
 * box across sans/mono/serif stacks and at README scale-downs.
 */
export function estimateTextWidth(
  text: string,
  fontSize: number,
  fontWeight: string | number = 400,
): number {
  let units = 0;
  for (const ch of text) {
    if (ch === " " || ch === "·" || ch === "|" || ch === "…") units += 0.34;
    else if ("iljtfI.,:;'!()[]".includes(ch)) units += 0.36;
    else if ("mwMW@%".includes(ch)) units += 0.92;
    else if (ch >= "A" && ch <= "Z") units += 0.72;
    else if (ch >= "0" && ch <= "9") units += 0.62;
    else units += 0.58;
  }
  const bold = Number(fontWeight) >= 600 || fontWeight === "bold" ? 1.06 : 1;
  return units * fontSize * bold;
}

/** Truncate with an ellipsis so the estimated width fits maxWidth px. */
export function fitText(
  text: string,
  maxWidth: number,
  fontSize: number,
  fontWeight: string | number = 400,
): string {
  if (estimateTextWidth(text, fontSize, fontWeight) <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && estimateTextWidth(`${out}…`, fontSize, fontWeight) > maxWidth) {
    out = out.slice(0, -1).trimEnd();
  }
  return `${out}…`;
}

/** Largest size <= fontSize (down to minSize) at which text fits maxWidth. */
export function fitFontSize(
  text: string,
  maxWidth: number,
  fontSize: number,
  minSize = 8,
  fontWeight: string | number = 400,
): number {
  let size = fontSize;
  while (size > minSize && estimateTextWidth(text, size, fontWeight) > maxWidth) {
    size = Math.max(minSize, size - 0.5);
  }
  return size;
}

/** Word-wrap into at most maxLines lines that each fit maxWidth px. */
export function wrapText(
  text: string,
  maxWidth: number,
  fontSize: number,
  maxLines = 2,
  fontWeight: string | number = 400,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (estimateTextWidth(next, fontSize, fontWeight) <= maxWidth) {
      line = next;
    } else if (!line) {
      // Single oversized word: fit it before it can be emitted as a line.
      line = fitText(word, maxWidth, fontSize, fontWeight);
    } else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (lines.length < maxLines) {
    const consumed = lines.join(" ").split(/\s+/).filter(Boolean).length;
    const rest = words.slice(consumed).join(" ");
    if (rest) lines.push(fitText(rest, maxWidth, fontSize, fontWeight));
  }
  return lines.length ? lines : [fitText(text, maxWidth, fontSize, fontWeight)];
}
