import type { CardRenderer } from "../types.js";
import type { LanguageRepoMatrixParams } from "../params.js";
import { openChart, unavailable, footnote, truncate } from "./chart-helpers.js";
import { escapeXml } from "../svg/escape.js";
export const renderLanguageRepoMatrix: CardRenderer<LanguageRepoMatrixParams> = (input) => {
  const { snapshot, theme } = input;
  const b = openChart(input, "Language × Repo Matrix", "byte share per repository");
  const repos = (snapshot.extended?.repoDetails ?? []).slice(0, 8);
  if (!repos.length) return unavailable(b, theme, "Repository languages not collected yet");
  const totals = new Map<string, number>();
  repos.forEach((r) => r.languages.forEach((l) => totals.set(l.name, (totals.get(l.name) ?? 0) + l.bytes)));
  const langs = [...totals.entries()].sort((a, b2) => b2[1] - a[1]).slice(0, 6).map(([n]) => n);
  if (!langs.length) return unavailable(b, theme, "No language data in sampled repositories");
  const x0 = 150, y0 = 66, cellW = 50, cellH = 18;
  langs.forEach((name, i) => b.text({ x: x0 + i * cellW + cellW / 2, y: y0 - 6, content: truncate(name, 9), fontSize: 8, fill: theme.colors.textMuted, anchor: "middle" }));
  repos.forEach((r, ri) => {
    b.text({ x: x0 - 8, y: y0 + ri * cellH + 12, content: truncate(r.nameWithOwner.split("/")[1] ?? r.nameWithOwner, 20), fontSize: 9, fill: theme.colors.text, anchor: "end" });
    const total = r.languages.reduce((s, l) => s + l.bytes, 0) || 1;
    langs.forEach((name, li) => {
      const share = (r.languages.find((l) => l.name === name)?.bytes ?? 0) / total;
      const heat = theme.heat[Math.min(4, Math.floor(share * 5))]!;
      b.raw(`<rect x="${x0 + li * cellW}" y="${y0 + ri * cellH}" width="${cellW - 3}" height="${cellH - 3}" rx="3" fill="${escapeXml(share ? heat : theme.colors.bgAlt)}"><title>${escapeXml(r.nameWithOwner)} ${escapeXml(name)} ${Math.round(share * 100)}%</title></rect>`);
    });
  });
  footnote(b, theme, "Top repositories × top languages, intensity = byte share");
  return b.build();
};
