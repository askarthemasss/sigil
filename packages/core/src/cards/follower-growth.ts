import type { CardRenderer } from "../types.js";
import type { FollowerGrowthParams } from "../params.js";
import { openChart, unavailable, footnote, axisLine, fmt } from "./chart-helpers.js";
import { escapeXml } from "../svg/escape.js";
export const renderFollowerGrowth: CardRenderer<FollowerGrowthParams> = (input) => {
  const { snapshot, theme } = input;
  const b = openChart(input, "Follower Growth", "accumulated daily snapshots");
  const history = snapshot.extended?.followerHistory;
  if (!history?.length) return unavailable(b, theme, "Follower history collecting — no points yet");
  if (history.length < 2) {
    b.text({ x: 247, y: 122, content: fmt(history[0]!.count), fontSize: 30, fontWeight: 700, fill: theme.colors.text, anchor: "middle" });
    b.text({ x: 247, y: 146, content: `followers · collecting since ${history[0]!.date}`, fontSize: 11, fill: theme.colors.textMuted, anchor: "middle" });
    footnote(b, theme, "History accumulates from daily snapshots — no fake backfill");
    return b.build();
  }
  const min = Math.min(...history.map((h) => h.count)), max = Math.max(...history.map((h) => h.count));
  const span = Math.max(max - min, 1);
  const x0 = 44, x1 = 462, baseY = 210, topY = 70;
  const t0 = Date.parse(history[0]!.date), t1 = Date.parse(history[history.length - 1]!.date);
  const tSpan = Math.max(t1 - t0, 1);
  const pts = history.map((h) => `${(x0 + ((Date.parse(h.date) - t0) / tSpan) * (x1 - x0)).toFixed(1)},${(baseY - ((h.count - min) / span) * (baseY - topY)).toFixed(1)}`);
  b.raw(`<polyline points="${pts.join(" ")}" fill="none" stroke="${escapeXml(theme.colors.accent)}" stroke-width="2.5"/>`);
  axisLine(b, theme, x0, baseY, x1);
  b.text({ x: x0, y: baseY + 16, content: history[0]!.date, fontSize: 9, fill: theme.colors.textMuted });
  b.text({ x: x1, y: baseY + 16, content: `${fmt(history[history.length - 1]!.count)} followers`, fontSize: 10, fontWeight: 600, fill: theme.colors.text, anchor: "end" });
  footnote(b, theme, `${history.length} daily points · accumulated, never backfilled`);
  return b.build();
};
