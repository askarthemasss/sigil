import type { CardRenderer } from "../types.js";
import type { PunchcardParams } from "../params.js";
import { openChart, unavailable, footnote } from "./chart-helpers.js";
import { escapeXml } from "../svg/escape.js";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Shift a UTC weekday/hour matrix into a fixed UTC offset (hours). */
export function shiftHoursUtc(matrix: number[][], offsetHours: number): number[][] {
  const out = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  matrix.forEach((row, day) => row.forEach((count, hour) => {
    const shifted = hour + offsetHours;
    const dayShift = Math.floor(shifted / 24);
    const row = out[(day + dayShift + 7) % 7]!; const h = Math.floor(((shifted % 24) + 24) % 24); row[h] = (row[h] ?? 0) + count;
  }));
  return out;
}

export const renderPunchcard: CardRenderer<PunchcardParams> = (input) => {
  const { snapshot, theme, params } = input;
  const b = openChart(input, "Punchcard", `commits by weekday × hour (${params.tz_label})`);
  const raw = snapshot.extended?.commitHoursUtc;
  if (!raw?.length) return unavailable(b, theme, "Commit hour data not collected yet");
  const matrix = shiftHoursUtc(raw, params.utc_offset);
  const max = Math.max(...matrix.flat(), 1);
  const total = matrix.flat().reduce((s, v) => s + v, 0);
  if (!total) return unavailable(b, theme, "No sampled commits yet");
  const cellW = 16.5, cellH = 20, x0 = 58, y0 = 62;
  matrix.forEach((row, day) => {
    b.text({ x: x0 - 8, y: y0 + day * cellH + 13, content: DAYS[day]!, fontSize: 10, fill: theme.colors.textMuted, anchor: "end" });
    row.forEach((count, hour) => {
      const frac = count / max;
      const heat = theme.heat[Math.min(4, Math.floor(frac * 5))]!;
      b.raw(`<rect x="${x0 + hour * cellW}" y="${y0 + day * cellH}" width="${cellW - 2}" height="${cellH - 3}" rx="3" fill="${escapeXml(count ? heat : theme.colors.bgAlt)}"><title>${DAYS[day]} ${hour}:00 — ${count} commits</title></rect>`);
    });
  });
  [0, 6, 12, 18, 23].forEach((h) => b.text({ x: x0 + h * cellW + 7, y: y0 + 7 * cellH + 14, content: `${h}`, fontSize: 9, fill: theme.colors.textMuted, anchor: "middle" }));
  footnote(b, theme, `Sampled from recent commit history · ${total} commits`);
  return b.build();
};
