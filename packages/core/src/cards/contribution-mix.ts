import type { CardRenderer } from "../types.js";
import type { ContributionMixParams } from "../params.js";
import { openChart, unavailable, palette, monthLabel, footnote, axisLine } from "./chart-helpers.js";

export const renderContributionMix: CardRenderer<ContributionMixParams> = (input) => {
  const { snapshot, theme } = input;
  const b = openChart(input, "Contribution Mix", "by month, last 12 months");
  const data = snapshot.extended?.monthlyMix;
  if (!data?.length) return unavailable(b, theme, "Monthly mix not collected yet");
  const colors = palette(theme);
  const keys = ["commits", "prs", "issues", "reviews"] as const;
  const labels = ["Commits", "PRs", "Issues", "Reviews"];
  const max = Math.max(...data.map((d) => keys.reduce((s, k) => s + d[k], 0)), 1);
  const baseY = 212, topY = 62, slot = 423 / data.length;
  data.forEach((d, i) => {
    let y = baseY;
    keys.forEach((k, ki) => {
      const h = (d[k] / max) * (baseY - topY);
      if (h > 0) { y -= h; b.rect({ x: 36 + i * slot + 3, y, width: slot - 8, height: h, fill: colors[ki]! }); }
    });
    b.text({ x: 36 + i * slot + slot / 2, y: baseY + 16, content: monthLabel(d.month), fontSize: 9, fill: theme.colors.textMuted, anchor: "middle" });
  });
  axisLine(b, theme, 32, baseY, 471);
  labels.forEach((label, i) => {
    b.rect({ x: 36 + i * 105, y: 46, width: 10, height: 10, rx: 2, fill: colors[i]! });
    b.text({ x: 50 + i * 105, y: 55, content: label, fontSize: 10, fill: theme.colors.textMuted });
  });
  footnote(b, theme, "Commits, PRs, issues and reviews per month (contributions collection)");
  return b.build();
};
