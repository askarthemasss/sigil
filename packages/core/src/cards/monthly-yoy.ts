import type { CardRenderer } from "../types.js";
import type { MonthlyYoyParams } from "../params.js";
import { openChart, unavailable, palette, monthLabel, footnote, axisLine } from "./chart-helpers.js";

export const renderMonthlyYoy: CardRenderer<MonthlyYoyParams> = (input) => {
  const { snapshot, theme, now } = input;
  const b = openChart(input, "Monthly YoY", "contributions by month");
  const years = [...snapshot.years].sort((a, b2) => a.year - b2.year);
  const current = years.find((y) => y.year === now.getUTCFullYear()) ?? years[years.length - 1];
  if (!current) return unavailable(b, theme, "Contribution calendar unavailable");
  const previous = years.find((y) => y.year === current.year - 1);
  const monthly = (entry: typeof current | undefined) => {
    const out = Array.from({ length: 12 }, () => 0);
    if (!entry) return out;
    entry.days.forEach((count, i) => {
      const d = new Date(Date.UTC(entry.year, 0, 1 + i));
      if (d.getUTCFullYear() === entry.year) { const m = d.getUTCMonth(); out[m] = (out[m] ?? 0) + count; }
    });
    return out;
  };
  const cur = monthly(current), prev = monthly(previous);
  const max = Math.max(...cur, ...prev, 1);
  const colors = palette(theme);
  const baseY = 212, topY = 70, slot = 423 / 12;
  cur.forEach((value, i) => {
    const h = (value / max) * (baseY - topY);
    b.rect({ x: 36 + i * slot + 4, y: baseY - h, width: slot / 2 - 5, height: h, rx: 2, fill: colors[0]! });
    const hp = (prev[i]! / max) * (baseY - topY);
    b.rect({ x: 36 + i * slot + slot / 2, y: baseY - hp, width: slot / 2 - 5, height: hp, rx: 2, fill: colors[5]!, opacity: 0.65 });
    b.text({ x: 36 + i * slot + slot / 2, y: baseY + 16, content: monthLabel(`2026-${String(i + 1).padStart(2, "0")}`), fontSize: 9, fill: theme.colors.textMuted, anchor: "middle" });
  });
  axisLine(b, theme, 32, baseY, 471);
  b.rect({ x: 36, y: 46, width: 10, height: 10, rx: 2, fill: colors[0]! });
  b.text({ x: 50, y: 55, content: String(current.year), fontSize: 10, fill: theme.colors.textMuted });
  b.rect({ x: 110, y: 46, width: 10, height: 10, rx: 2, fill: colors[5]!, opacity: 0.65 });
  b.text({ x: 124, y: 55, content: previous ? String(previous.year) : "no prior year", fontSize: 10, fill: theme.colors.textMuted });
  footnote(b, theme, previous ? "Daily contribution calendar, grouped by month" : "Prior year not in snapshot — showing current year only");
  return b.build();
};
