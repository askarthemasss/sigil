import type { CardRenderer } from "../types.js";
import type { PrCycleTimeParams } from "../params.js";
import { openChart, unavailable, footnote, axisLine, monthLabel, fmt } from "./chart-helpers.js";
import { escapeXml } from "../svg/escape.js";
export const renderPrCycleTime: CardRenderer<PrCycleTimeParams> = (input) => {
  const { snapshot, theme } = input;
  const b = openChart(input, "PR Cycle Time", "median hours open to merge");
  const data = snapshot.extended?.prCycle;
  if (!data?.length) return unavailable(b, theme, "PR cycle data not collected yet");
  const maxMerged = Math.max(...data.map((d) => d.merged), 1);
  const medians = data.map((d) => d.medianHours ?? 0);
  const maxHours = Math.max(...medians, 1);
  const baseY = 210, topY = 74, slot = 423 / data.length;
  data.forEach((d, i) => {
    const h = (d.merged / maxMerged) * (baseY - topY) * 0.55;
    b.rect({ x: 40 + i * slot + 5, y: baseY - h, width: slot - 10, height: h, rx: 2, fill: theme.colors.accent, opacity: 0.35 });
    b.text({ x: 40 + i * slot + slot / 2, y: baseY + 16, content: monthLabel(d.month), fontSize: 9, fill: theme.colors.textMuted, anchor: "middle" });
  });
  const pts = data.map((d, i) => `${(40 + i * slot + slot / 2).toFixed(1)},${(baseY - ((d.medianHours ?? 0) / maxHours) * (baseY - topY)).toFixed(1)}`);
  b.raw(`<polyline points="${pts.join(" ")}" fill="none" stroke="${escapeXml(theme.colors.accent2)}" stroke-width="2.5"/>`);
  axisLine(b, theme, 36, baseY, 471);
  const last = [...data].reverse().find((d) => d.medianHours !== null);
  b.text({ x: 462, y: 56, content: last ? `${fmt(last.medianHours ?? 0)}h median` : "no merges sampled", fontSize: 12, fontWeight: 600, fill: theme.colors.text, anchor: "end" });
  footnote(b, theme, snapshot.extended?.prCycleSampled ? "Sampled merged PRs · bars = merged count" : "Merged PRs · bars = merged count");
  return b.build();
};
