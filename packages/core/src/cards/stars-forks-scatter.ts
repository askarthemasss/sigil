import type { CardRenderer } from "../types.js";
import type { StarsForksScatterParams } from "../params.js";
import {
  openChart,
  unavailable,
  footnote,
  axisLine,
  safeColor,
  fitLabel,
} from "./chart-helpers.js";
import { escapeXml } from "../svg/escape.js";
export const renderStarsForksScatter: CardRenderer<StarsForksScatterParams> = (input) => {
  const { snapshot, theme } = input;
  const b = openChart(input, "Stars vs Forks", "each dot is a repository");
  const repos = snapshot.extended?.repoDetails?.length
    ? snapshot.extended.repoDetails
    : snapshot.topRepos.map((r) => ({ ...r, watchers: 0 }));
  if (!repos.length) return unavailable(b, theme, "Repository data unavailable");
  const maxStars = Math.max(...repos.map((r) => r.stars), 1);
  const maxForks = Math.max(...repos.map((r) => r.forks), 1);
  const x0 = 48,
    x1 = 458,
    baseY = 212,
    topY = 64;
  axisLine(b, theme, x0, baseY, x1);
  b.raw(
    `<line x1="${x0}" y1="${topY}" x2="${x0}" y2="${baseY}" stroke="${escapeXml(theme.colors.border)}"/>`,
  );
  const labelled = [...repos].sort((a, b2) => b2.stars - a.stars).slice(0, 4);
  repos.forEach((r) => {
    const x = x0 + Math.sqrt(r.stars / maxStars) * (x1 - x0);
    const y = baseY - Math.sqrt(r.forks / maxForks) * (baseY - topY);
    const rad = 4 + Math.min(8, Math.sqrt(r.watchers ?? 0));
    b.raw(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}" fill="${escapeXml(safeColor(r.language?.color, theme.colors.accent))}" fill-opacity="0.75"><title>${escapeXml(r.nameWithOwner)} — ${r.stars} stars, ${r.forks} forks</title></circle>`,
    );
    if (labelled.includes(r as never)) {
      const label = fitLabel(r.nameWithOwner.split("/")[1] ?? r.nameWithOwner, 110, 9);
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
    content: "stars →",
    fontSize: 9,
    fill: theme.colors.textMuted,
    anchor: "end",
  });
  b.text({
    x: x0 - 6,
    y: topY,
    content: "forks",
    fontSize: 9,
    fill: theme.colors.textMuted,
    anchor: "end",
  });
  footnote(b, theme, "Square-root scales · dot size = watchers · colour = primary language");
  return b.build();
};
