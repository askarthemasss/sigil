import type { CardRenderer } from "../types.js";
import type { RepoHealthParams } from "../params.js";
import { openChart, unavailable, footnote, truncate } from "./chart-helpers.js";
import { escapeXml } from "../svg/escape.js";
export const renderRepoHealth: CardRenderer<RepoHealthParams> = (input) => {
  const { snapshot, theme, now } = input;
  const b = openChart(input, "Repo Health", "top repositories scorecard");
  const repos = (snapshot.extended?.repoDetails ?? []).slice(0, 6);
  if (!repos.length) return unavailable(b, theme, "Repository details not collected yet");
  const cols = ["fresh", "issues", "PRs", "license", "CI"];
  cols.forEach((c, i) => b.text({ x: 210 + i * 52, y: 58, content: c, fontSize: 9, fill: theme.colors.textMuted, anchor: "middle" }));
  repos.forEach((r, ri) => {
    const y = 82 + ri * 26;
    const idleDays = (now.getTime() - Date.parse(r.pushedAt)) / 86400000;
    const states = [idleDays < 90, r.openIssues < 10, r.openPrs < 5, Boolean(r.license), r.ciState === "SUCCESS"];
    b.text({ x: 24, y: y + 4, content: truncate(r.nameWithOwner.split("/")[1] ?? r.nameWithOwner, 24), fontSize: 11, fill: theme.colors.text });
    states.forEach((ok, i) => {
      const known = i < 4 || r.ciState !== null;
      b.raw(`<circle cx="${210 + i * 52}" cy="${y}" r="6" fill="${escapeXml(!known ? theme.colors.textMuted : ok ? theme.colors.success : theme.colors.warning)}"><title>${cols[i]}: ${!known ? "unknown" : ok ? "ok" : "attention"}</title></circle>`);
    });
  });
  footnote(b, theme, "Fresh = pushed <90d · CI unknown shown grey, never guessed");
  return b.build();
};
