import { describe, it, expect } from "vitest";
import { CARD_RENDERERS, CARD_PARAM_SCHEMAS, resolveTheme, type CardId, type GithubSnapshot } from "../index.js";

const snapshot: GithubSnapshot = {
  schema: 1, login: "octocat", githubId: 1, name: "Octo", bio: null,
  createdAt: "2011-01-01T00:00:00Z", avatarDataUri: null,
  followers: 10, following: 1, gists: 0, organizations: 0,
  totals: { commits: 100, prsOpened: 5, prsMerged: 4, reviews: 2, issues: 3, ownedRepos: 4, contributedTo: 2, discussionAnswers: 0, starsEarned: 150, forksEarned: 20, restrictedContributions: 0 },
  streak: { current: 3, currentStart: null, longest: 9, longestStart: null, longestEnd: null, totalContributions: 365, activeDays: 120, busiestDay: null },
  years: [
    { year: 2025, total: 100, days: Array.from({ length: 365 }, (_, i) => i % 3) },
    { year: 2026, total: 200, days: Array.from({ length: 365 }, (_, i) => i % 5) },
  ],
  languages: [{ name: "TypeScript", color: "#3178c6", bytes: 1000 }],
  topRepos: [],
  extended: {
    ossImpact: { total: 30, sampled: 30, orgs: [{ org: "angular", count: 12 }, { org: "spartan-ng", count: 8 }] },
    monthlyMix: Array.from({ length: 12 }, (_, i) => ({ month: `2026-${String(i + 1).padStart(2, "0")}`, commits: 10 + i, prs: 2, issues: 1, reviews: 3 })),
    commitHoursUtc: Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => (d + h) % 7)),
    languageTrend: [{ quarter: "2026-Q1", shares: [{ name: "TypeScript", color: "#3178c6", bytes: 800 }, { name: "Rust", color: "#dea584", bytes: 200 }] }],
    repoDetails: ["alpha", "beta", "gamma"].map((name, i) => ({ nameWithOwner: `octocat/${name}`, createdAt: "2020-01-01T00:00:00Z", pushedAt: "2026-12-20T00:00:00Z", stars: 100 - i * 30, forks: 20 - i * 5, watchers: 10, language: { name: "TypeScript", color: "#3178c6" }, languages: [{ name: "TypeScript", color: "#3178c6", bytes: 900 }, { name: "Rust", color: "#dea584", bytes: 100 }], topics: ["ai", "angular", "mcp"], openIssues: 2, openPrs: 1, license: "MIT", ciState: "SUCCESS", isArchived: false })),
    starsTimeline: [{ date: "2025-01-01", total: 10 }, { date: "2026-01-01", total: 80 }],
    starsSampled: true,
    releases: [{ repo: "octocat/alpha", date: "2026-11-01" }, { repo: "octocat/alpha", date: "2026-12-01" }],
    followerHistory: [{ date: "2026-11-01", count: 90 }, { date: "2026-12-01", count: 110 }],
  },
  fetchedAt: "2026-12-22T00:00:00Z", source: "public_pool",
};

const BATCH2: CardId[] = ["stars-growth", "stars-forks-scatter", "repo-bubble-map", "topic-radar", "language-repo-matrix", "release-cadence", "repo-health", "follower-growth"];

describe("batch2 chart cards", () => {
  for (const id of BATCH2) {
    it(`${id} renders themed, deterministic, empty-safe SVG`, () => {
      const input = { snapshot, theme: resolveTheme("obsidian"), params: CARD_PARAM_SCHEMAS[id].parse({ user: "octocat" }), now: new Date("2026-12-22T00:00:00Z") };
      const svg = CARD_RENDERERS[id](input);
      expect(svg.startsWith("<svg")).toBe(true);
      expect(svg).not.toContain("NaN");
      expect(svg).not.toContain("undefined");
      expect(CARD_RENDERERS[id](input)).toBe(svg);
      const empty = { ...snapshot, extended: undefined, years: [] };
      const emptySvg = CARD_RENDERERS[id]({ ...input, snapshot: empty, theme: resolveTheme("paper") });
      expect(emptySvg).not.toContain("NaN");
    });
  }
});
