import type { CardRenderer } from "../types.js";
import type { IssueFlowParams } from "../params.js";
import { openChart, unavailable, footnote, axisLine, monthLabel, palette } from "./chart-helpers.js";
import { escapeXml } from "../svg/escape.js";
export const renderIssueFlow: CardRenderer<IssueFlowParams> = (input) => {
  const { snapshot, theme } = input;
  const b = openChart(input, "Issue Flow", "opened vs closed by month");
  const data = snapshot.extended?.issueFlow;
  if (!data?.length) return unavailable(b, theme, "Issue flow data not collected yet");
  const colors = palette(theme);
  const max = Math.max(...data.flatMap((d) => [d.opened, d.closed]), 1);
  const baseY = 210, topY = 74, slot = 423 / data.length;
  let backlog = 0;
  const backlogPts: string[] = [];
  data.forEach((d, i) => {
    const x = 40 + i * slot;
    const ho = (d.opened / max) * (baseY - topY), hc = (d.closed / max) * (baseY - topY);
    b.rect({ x: x + 3, y: baseY - ho, width: slot / 2 - 4, height: ho, rx: 2, fill: colors[0]! });
    b.rect({ x: x + slot / 2, y: baseY - hc, width: slot / 2 - 4, height: hc, rx: 2, fill: colors[2]!, opacity: 0.85 });
    backlog += d.opened - d.closed;
    backlogPts.push(`${(x + slot / 2).toFixed(1)},${(baseY - Math.max(0, backlog) / (max * 2) * (baseY - topY)).toFixed(1)}`);
    b.text({ x: x + slot / 2, y: baseY + 16, content: monthLabel(d.month), fontSize: 9, fill: theme.colors.textMuted, anchor: "middle" });
  });
  b.raw(`<polyline points="${backlogPts.join(" ")}" fill="none" stroke="${escapeXml(theme.colors.warning)}" stroke-width="2" stroke-dasharray="4 3"/>`);
  axisLine(b, theme, 36, baseY, 471);
  footnote(b, theme, snapshot.extended?.issueFlowSampled ? "Sampled issues · dashed = net backlog trend" : "Issues · dashed = net backlog trend");
  return b.build();
};
