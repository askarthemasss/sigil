import { getDemoSnapshot } from "../src/services/snapshot-service.js";
import { expect, it } from "vitest";
import { resolveTheme, type GithubSnapshot } from "@sigil/core";
import { renderPreview } from "../src/lib/preview.js";
import type { PackCard } from "../src/types.js";

const snapshot = {
  login: "octocat",
  topRepos: [
    {
      nameWithOwner: "octocat/real",
      description: "Real repo",
      stars: 2,
      forks: 1,
      language: null,
      pushedAt: "2024-01-01",
      isArchived: false,
    },
  ],
  years: [{ year: 2024, days: [1], total: 1 }],
  languages: [],
  totals: { starsEarned: 2 },
} as unknown as GithubSnapshot;
const theme = resolveTheme("obsidian");
function preview(card: PackCard) {
  return renderPreview({ card, snapshot, theme });
}

it("the Studio preview does not substitute explicit unavailable repository and year selections", () => {
  const missing = preview({ uid: "repo", card: "repo", params: { repo: "missing" } });
  expect(missing).toContain("Repository unavailable");
  expect(missing).not.toContain("octocat/real");
  expect(preview({ uid: "repo", card: "repo", params: { repo: "" } })).toContain("octocat/real");
  for (const card of ["skyline", "almanac"] as const) {
    const unavailable = preview({ uid: card, card, params: { year: "2010" } });
    expect(unavailable).toContain("Year unavailable");
    expect(unavailable).not.toContain("2024");
  }
});

it("uses the same validation contract as the Worker instead of raw invalid params", () => {
  expect(
    preview({
      uid: "languages",
      card: "languages",
      params: { size_weight: "0", count_weight: "0" },
    }),
  ).toContain("Invalid card parameters");
});

it("applies the validated card text color to the preview like the Worker", () => {
  const svg = renderPreview({
    snapshot: getDemoSnapshot("torvalds"),
    theme,
    card: { uid: "a", card: "overview", params: { text: "123abc" } },
  });
  expect(svg).toContain("#123abc");
});
