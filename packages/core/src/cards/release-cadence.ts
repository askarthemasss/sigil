import type { CardRenderer } from "../types.js";
import type { ReleaseCadenceParams } from "../params.js";
import { openChart, unavailable, footnote, palette, truncate } from "./chart-helpers.js";
import { escapeXml } from "../svg/escape.js";
export const renderReleaseCadence: CardRenderer<ReleaseCadenceParams> = (input) => {
  const { snapshot, theme, now } = input;
  const b = openChart(input, "Release Cadence", "releases per repository");
  const releases = snapshot.extended?.releases;
  if (!releases?.length) return unavailable(b, theme, "No releases found in sampled repositories");
  const start = now.getTime() - 365 * 86400000;
  const byRepo = new Map<string, string[]>();
  releases.filter((r) => Date.parse(r.date) >= start).forEach((r) => byRepo.set(r.repo, [...(byRepo.get(r.repo) ?? []), r.date]));
  if (!byRepo.size) return unavailable(b, theme, "No releases in the last 12 months");
  const rows = [...byRepo.entries()].sort((a, b2) => b2[1].length - a[1].length).slice(0, 6);
  const colors = palette(theme);
  const x0 = 150, x1 = 462;
  rows.forEach(([repo, dates], i) => {
    const y = 76 + i * 26;
    b.text({ x: x0 - 8, y: y + 4, content: truncate(repo.split("/")[1] ?? repo, 20), fontSize: 10, fill: theme.colors.text, anchor: "end" });
    b.raw(`<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="${escapeXml(theme.colors.border)}"/>`);
    dates.forEach((date) => {
      const t = Date.parse(date);
      if (t < start) return;
      const x = x0 + ((t - start) / (now.getTime() - start)) * (x1 - x0);
      b.raw(`<circle cx="${x.toFixed(1)}" cy="${y}" r="4" fill="${escapeXml(colors[i % colors.length]!)}"><title>${escapeXml(repo)} ${date}</title></circle>`);
    });
  });
  footnote(b, theme, "Last 12 months · sampled from top repositories (20 releases each)");
  return b.build();
};
