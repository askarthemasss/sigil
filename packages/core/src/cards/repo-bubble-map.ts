import type { CardRenderer } from "../types.js";
import type { RepoBubbleMapParams } from "../params.js";
import {
  openChart,
  unavailable,
  footnote,
  axisLine,
  safeColor,
  fitLabel,
} from "./chart-helpers.js";
import { escapeXml } from "../svg/escape.js";
export const renderRepoBubbleMap: CardRenderer<RepoBubbleMapParams> = (input) => {
  const { snapshot, theme, now } = input;
  const b = openChart(input, "Repo Bubble Map", "age × recent activity");
  const repos = snapshot.extended?.repoDetails;
  if (!repos?.length) return unavailable(b, theme, "Repository details not collected yet");
  const ages = repos.map((r) =>
    Math.max(0, (now.getTime() - Date.parse(r.createdAt)) / 86400000 / 365),
  );
  const idle = repos.map((r) => Math.max(0, (now.getTime() - Date.parse(r.pushedAt)) / 86400000));
  const maxAge = Math.max(...ages, 1),
    maxStars = Math.max(...repos.map((r) => r.stars), 1);
  const x0 = 48,
    x1 = 458,
    baseY = 212,
    topY = 64;
  axisLine(b, theme, x0, baseY, x1);
  repos.forEach((r, i) => {
    const x = x0 + (ages[i]! / maxAge) * (x1 - x0);
    const activity = 1 - Math.min(1, Math.log1p(idle[i]!) / Math.log1p(730));
    const y = baseY - activity * (baseY - topY);
    const rad = 4 + Math.sqrt(r.stars / maxStars) * 12;
    b.raw(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}" fill="${escapeXml(safeColor(r.language?.color, theme.colors.accent))}" fill-opacity="0.7"><title>${escapeXml(r.nameWithOwner)} — ${ages[i]!.toFixed(1)}y old, pushed ${Math.round(idle[i]!)}d ago, ${r.stars} stars</title></circle>`,
    );
    if (r.stars === maxStars) {
      const label = fitLabel(r.nameWithOwner.split("/")[1] ?? "", 110, 9);
      const flip = x + rad + 115 > 471;
      b.text({
        x: flip ? x - rad - 3 : x + rad + 3,
        y: y + 3,
        content: label,
        fontSize: 9,
        fill: theme.colors.textMuted,
        anchor: flip ? "end" : "start",
      });
    }
  });
  b.text({
    x: x1,
    y: baseY + 16,
    content: "repo age →",
    fontSize: 9,
    fill: theme.colors.textMuted,
    anchor: "end",
  });
  b.text({
    x: x0 - 6,
    y: topY,
    content: "active",
    fontSize: 9,
    fill: theme.colors.textMuted,
    anchor: "end",
  });
  footnote(b, theme, "Bubble = stars · top = recently pushed, bottom = dormant");
  return b.build();
};
