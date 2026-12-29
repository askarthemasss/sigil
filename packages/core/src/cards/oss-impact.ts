import type { CardRenderer } from "../types.js";
import type { OssImpactParams } from "../params.js";
import { openChart, unavailable, palette, fmt, footnote, truncate } from "./chart-helpers.js";

export const renderOssImpact: CardRenderer<OssImpactParams> = (input) => {
  const { snapshot, theme, params } = input;
  const b = openChart(input, "OSS Impact", "merged PRs in other projects");
  const data = snapshot.extended?.ossImpact;
  if (!data) return unavailable(b, theme, "OSS impact data not collected yet");
  const orgs = data.orgs.slice(0, params.orgs_count);
  if (!orgs.length) return unavailable(b, theme, "No merged external PRs found");
  const colors = palette(theme);
  const max = Math.max(...orgs.map((o) => o.count), 1);
  orgs.forEach((o, i) => {
    const y = 64 + i * 26;
    b.text({ x: 24, y: y + 12, content: truncate(o.org, 22), fontSize: 11, fill: theme.colors.text });
    b.rect({ x: 190, y, width: Math.max(4, (o.count / max) * 220), height: 14, rx: 3, fill: colors[i % colors.length]! });
    b.text({ x: 420, y: y + 12, content: fmt(o.count), fontSize: 11, fontWeight: 600, fill: theme.colors.text });
  });
  footnote(b, theme, `${fmt(data.total)} merged external PRs total · grouped from ${fmt(data.sampled)} sampled`);
  return b.build();
};
