import { escapeXml, GITHUB_LOGIN_RE } from "@sigil/core";
import type { StudioState } from "../types.js";

type ExportPack = Pick<StudioState, "user" | "theme" | "overrides" | "cards" | "exportFormat">;

export function exportPack(
  { user, theme, overrides, cards, exportFormat }: ExportPack,
  origin: string,
): string {
  const getCardUrl = (cardId: string, params: Record<string, string>) => {
    // Without a configured Worker this still resolves to an explicit
    // placeholder host, and the panel warns that the URLs are not live.
    const url = new URL(`${origin}/c/${cardId}/${encodeURIComponent(user)}`);
    url.searchParams.set("theme", theme);
    Object.entries(params).forEach(([k, v]) => {
      if (v) url.searchParams.set(k, v);
    });
    Object.entries(overrides).forEach(([k, v]) => {
      if (v && typeof v === "string") url.searchParams.set(k, v.replace("#", ""));
    });
    return url.toString();
  };

  if (!GITHUB_LOGIN_RE.test(user)) return "<!-- Invalid GitHub username -->";
  if (cards.length === 0) return "<!-- No cards configured -->";

  const profileUrl = `https://github.com/${user}`;

  switch (exportFormat) {
    case "markdown":
      return cards
        .map((c) => `[![${user}'s ${c.card}](${getCardUrl(c.card, c.params)})](${profileUrl})`)
        .join("\n\n");

    case "html":
      return cards
        .map(
          (c) =>
            `<a href="${profileUrl}"><img src="${escapeXml(getCardUrl(c.card, c.params))}" alt="${user}'s ${c.card}" /></a>`,
        )
        .join("\n");

    case "url":
      return cards.map((c) => getCardUrl(c.card, c.params)).join("\n");
  }
}
