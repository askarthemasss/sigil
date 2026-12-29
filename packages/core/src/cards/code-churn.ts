import type { CardRenderer } from "../types.js";
import type { CodeChurnParams } from "../params.js";
import { openChart, unavailable, footnote, axisLine, monthLabel, fmt } from "./chart-helpers.js";
export const renderCodeChurn: CardRenderer<CodeChurnParams> = (input) => {
  const { snapshot, theme } = input;
  const b = openChart(input, "Code Churn", "additions vs deletions by month");
  const data = snapshot.extended?.commitSample?.monthlyChurn;
  if (!data?.length) return unavailable(b, theme, "Churn data not collected yet");
  const max = Math.max(...data.flatMap((d) => [d.additions, d.deletions]), 1);
  const midY = 140, half = 72, slot = 423 / data.length;
  data.forEach((d, i) => {
    const x = 40 + i * slot;
    const ha = (d.additions / max) * half, hd = (d.deletions / max) * half;
    b.rect({ x: x + 3, y: midY - ha, width: slot / 2 - 4, height: ha, rx: 2, fill: theme.colors.success });
    b.rect({ x: x + slot / 2, y: midY, width: slot / 2 - 4, height: hd, rx: 2, fill: theme.colors.danger, opacity: 0.8 });
    b.text({ x: x + slot / 2, y: 232, content: monthLabel(d.month), fontSize: 9, fill: theme.colors.textMuted, anchor: "middle" });
  });
  axisLine(b, theme, 36, midY, 471);
  const net = data.reduce((s, d) => s + d.additions - d.deletions, 0);
  b.text({ x: 462, y: 56, content: `net ${net >= 0 ? "+" : ""}${fmt(net)}`, fontSize: 12, fontWeight: 600, fill: theme.colors.text, anchor: "end" });
  footnote(b, theme, "Sampled from recent commit history · green additions, red deletions");
  return b.build();
};
