import type { CardRenderer } from "../types.js";
import type { CircadianParams } from "../params.js";
import { openChart, unavailable, footnote } from "./chart-helpers.js";
import { shiftHoursUtc } from "./punchcard.js";
import { escapeXml } from "../svg/escape.js";

export const renderCircadian: CardRenderer<CircadianParams> = (input) => {
  const { snapshot, theme, params } = input;
  const b = openChart(input, "Circadian Dial", `commits by hour (${params.tz_label})`);
  const raw = snapshot.extended?.commitHoursUtc;
  if (!raw?.length) return unavailable(b, theme, "Commit hour data not collected yet");
  const matrix = shiftHoursUtc(raw, params.utc_offset);
  const byHour = Array.from({ length: 24 }, (_, h) => matrix.reduce((s, row) => s + row[h]!, 0));
  const total = byHour.reduce((s, v) => s + v, 0);
  if (!total) return unavailable(b, theme, "No sampled commits yet");
  const max = Math.max(...byHour, 1);
  const peak = byHour.indexOf(max);
  const cx = 170, cy = 148, r0 = 34, rMax = 82;
  byHour.forEach((count, h) => {
    const angle = (h / 24) * Math.PI * 2 - Math.PI / 2;
    const r = r0 + (count / max) * (rMax - r0);
    b.raw(`<line x1="${(cx + Math.cos(angle) * r0).toFixed(1)}" y1="${(cy + Math.sin(angle) * r0).toFixed(1)}" x2="${(cx + Math.cos(angle) * r).toFixed(1)}" y2="${(cy + Math.sin(angle) * r).toFixed(1)}" stroke="${escapeXml(h === peak ? theme.colors.accent2 : theme.colors.accent)}" stroke-width="7" stroke-linecap="round"><title>${h}:00 — ${count} commits</title></line>`);
  });
  [0, 6, 12, 18].forEach((h) => {
    const angle = (h / 24) * Math.PI * 2 - Math.PI / 2;
    b.text({ x: cx + Math.cos(angle) * (rMax + 16), y: cy + Math.sin(angle) * (rMax + 16) + 4, content: `${h}`, fontSize: 10, fill: theme.colors.textMuted, anchor: "middle" });
  });
  b.text({ x: 330, y: 104, content: `${peak}:00`, fontSize: 22, fontWeight: 700, fill: theme.colors.text });
  b.text({ x: 330, y: 122, content: "peak commit hour", fontSize: 10, fill: theme.colors.textMuted });
  b.text({ x: 330, y: 156, content: String(total), fontSize: 22, fontWeight: 700, fill: theme.colors.text });
  b.text({ x: 330, y: 174, content: "sampled commits", fontSize: 10, fill: theme.colors.textMuted });
  footnote(b, theme, "Sampled from recent commit history of top repositories");
  return b.build();
};
