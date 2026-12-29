import type { CardRenderer } from "../types.js";
import type { CommitSizeHistogramParams } from "../params.js";
import { openChart, unavailable, footnote, axisLine, fmt } from "./chart-helpers.js";
export const renderCommitSizeHistogram: CardRenderer<CommitSizeHistogramParams> = (input) => {
  const { snapshot, theme } = input;
  const b = openChart(input, "Commit Size", "lines changed per commit");
  const sizes = snapshot.extended?.commitSample?.sizes;
  if (!sizes?.length) return unavailable(b, theme, "Commit size data not collected yet");
  const edges = [0, 10, 50, 100, 250, 500, 1000, Infinity];
  const labels = ["<10", "10+", "50+", "100+", "250+", "500+", "1k+"];
  const bins = labels.map((_, i) => sizes.filter((s) => s >= edges[i]! && s < edges[i + 1]!).length);
  const sorted = [...sizes].sort((a, c) => a - c);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
  const max = Math.max(...bins, 1);
  const baseY = 210, topY = 74, slot = 423 / bins.length;
  bins.forEach((value, i) => {
    const h = (value / max) * (baseY - topY);
    b.rect({ x: 40 + i * slot + 6, y: baseY - h, width: slot - 12, height: h, rx: 3, fill: theme.colors.accent, opacity: 0.45 + 0.55 * (value / max) });
    b.text({ x: 40 + i * slot + slot / 2, y: baseY - h - 6, content: fmt(value), fontSize: 10, fill: theme.colors.text, anchor: "middle" });
    b.text({ x: 40 + i * slot + slot / 2, y: baseY + 16, content: labels[i]!, fontSize: 9, fill: theme.colors.textMuted, anchor: "middle" });
  });
  axisLine(b, theme, 36, baseY, 471);
  b.text({ x: 462, y: 56, content: `median ${fmt(median)}`, fontSize: 12, fontWeight: 600, fill: theme.colors.text, anchor: "end" });
  footnote(b, theme, `Sampled from recent commit history · ${fmt(sizes.length)} commits`);
  return b.build();
};
