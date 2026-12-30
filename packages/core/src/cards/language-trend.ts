import type { CardRenderer } from "../types.js";
import type { LanguageTrendParams } from "../params.js";
import {
  openChart,
  unavailable,
  palette,
  footnote,
  axisLine,
  safeColor,
  fitLabel,
} from "./chart-helpers.js";
import { escapeXml } from "../svg/escape.js";

export const renderLanguageTrend: CardRenderer<LanguageTrendParams> = (input) => {
  const { snapshot, theme } = input;
  const b = openChart(input, "Language Trend", "share by quarter");
  const data = snapshot.extended?.languageTrend;
  if (!data?.length) return unavailable(b, theme, "Language trend not collected yet");
  const totals = new Map<string, { color: string | null; bytes: number }>();
  data.forEach((q) =>
    q.shares.forEach((s) => {
      const cur = totals.get(s.name) ?? { color: s.color, bytes: 0 };
      cur.bytes += s.bytes;
      totals.set(s.name, cur);
    }),
  );
  const langs = [...totals.entries()].sort((a, b2) => b2[1].bytes - a[1].bytes).slice(0, 5);
  const colors = palette(theme);
  const baseY = 208,
    topY = 66,
    x0 = 40,
    x1 = 462;
  const x = (i: number) =>
    data.length === 1 ? (x0 + x1) / 2 : x0 + (i / (data.length - 1)) * (x1 - x0);
  const cumulative = data.map(() => 0);
  langs.forEach(([name, info], li) => {
    const tops: string[] = [],
      bottoms: string[] = [];
    data.forEach((q, i) => {
      const total = q.shares.reduce((s, v) => s + v.bytes, 0) || 1;
      const share = (q.shares.find((s) => s.name === name)?.bytes ?? 0) / total;
      const yBottom = baseY - cumulative[i]! * (baseY - topY);
      cumulative[i] = (cumulative[i] ?? 0) + share;
      const yTop = baseY - cumulative[i]! * (baseY - topY);
      tops.push(`${x(i).toFixed(1)},${yTop.toFixed(1)}`);
      bottoms.unshift(`${x(i).toFixed(1)},${yBottom.toFixed(1)}`);
    });
    b.raw(
      `<polygon points="${[...tops, ...bottoms].join(" ")}" fill="${escapeXml(safeColor(info.color, colors[li % colors.length]!))}" fill-opacity="0.75"><title>${escapeXml(name)}</title></polygon>`,
    );
  });
  axisLine(b, theme, x0, baseY, x1);
  data.forEach((q, i) =>
    b.text({
      x: x(i),
      y: baseY + 16,
      content: fitLabel(q.quarter, Math.max(34, 422 / Math.max(data.length, 1)), 9),
      fontSize: 9,
      fill: theme.colors.textMuted,
      anchor: "middle",
    }),
  );
  langs.forEach(([name, info], i) => {
    b.rect({
      x: 40 + i * 88,
      y: 46,
      width: 10,
      height: 10,
      rx: 2,
      fill: safeColor(info.color, colors[i % colors.length]!),
    });
    b.text({
      x: 54 + i * 88,
      y: 55,
      content: fitLabel(name, 70, 10),
      fontSize: 10,
      fill: theme.colors.textMuted,
    });
  });
  footnote(b, theme, "Approximation: top-repo language bytes bucketed by last-pushed quarter");
  return b.build();
};
