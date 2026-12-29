import type { CardRenderer } from "../types.js";
import type { TopicRadarParams } from "../params.js";
import { openChart, unavailable, footnote, truncate } from "./chart-helpers.js";
import { escapeXml } from "../svg/escape.js";
export const renderTopicRadar: CardRenderer<TopicRadarParams> = (input) => {
  const { snapshot, theme } = input;
  const b = openChart(input, "Topic Radar", "repo topics weighted by stars");
  const repos = snapshot.extended?.repoDetails;
  if (!repos?.length) return unavailable(b, theme, "Repository topics not collected yet");
  const weights = new Map<string, number>();
  repos.forEach((r) => r.topics.forEach((t) => weights.set(t, (weights.get(t) ?? 0) + 1 + r.stars)));
  const topics = [...weights.entries()].sort((a, b2) => b2[1] - a[1]).slice(0, 8);
  if (topics.length < 3) return unavailable(b, theme, "Not enough repo topics yet");
  const max = Math.max(...topics.map((t) => t[1]), 1);
  const cx = 180, cy = 148, maxR = 80;
  const point = (i: number, frac: number) => { const a = (i / topics.length) * Math.PI * 2 - Math.PI / 2; return { x: cx + Math.cos(a) * maxR * frac, y: cy + Math.sin(a) * maxR * frac }; };
  [0.33, 0.66, 1].forEach((f) => b.raw(`<circle cx="${cx}" cy="${cy}" r="${maxR * f}" fill="none" stroke="${escapeXml(theme.colors.border)}" opacity="0.6"/>`));
  const poly = topics.map((t, i) => { const p = point(i, Math.max(0.05, t[1] / max)); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(" ");
  b.raw(`<polygon points="${poly}" fill="${escapeXml(theme.colors.accent)}" fill-opacity="0.22" stroke="${escapeXml(theme.colors.accent)}" stroke-width="2"/>`);
  topics.forEach(([name], i) => { const p = point(i, 1.2); b.text({ x: p.x, y: p.y + 3, content: truncate(name, 14), fontSize: 9, fill: theme.colors.textMuted, anchor: "middle" }); });
  topics.slice(0, 4).forEach(([name, w], i) => {
    b.text({ x: 340, y: 92 + i * 34, content: truncate(name, 18), fontSize: 12, fontWeight: 600, fill: theme.colors.text });
    b.text({ x: 340, y: 106 + i * 34, content: `weight ${Math.round(w)}`, fontSize: 9, fill: theme.colors.textMuted });
  });
  footnote(b, theme, "Topics from top repositories, weighted by stars");
  return b.build();
};
