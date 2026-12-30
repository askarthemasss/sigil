import { describe, it, expect } from "vitest";
import {
  CARD_RENDERERS,
  CARD_PARAM_SCHEMAS,
  resolveTheme,
  type CardId,
  type GithubSnapshot,
} from "../index.js";
import { estimateTextWidth, fitText, wrapText } from "../svg/text-fit.js";

const longRepo = {
  nameWithOwner: "askarthemasss/a-very-long-repository-name-for-layout",
  description:
    "A deliberately long repository description that must wrap inside the card instead of clipping at the right edge of the SVG viewBox",
  stars: 12345,
  forks: 6789,
  language: { name: "Jupyter Notebook", color: "#DA5B0B" },
  pushedAt: "2026-12-22T00:00:00Z",
  isArchived: false,
};

const snapshot = {
  schema: 1,
  login: "askarthemasss",
  githubId: 1,
  name: "Mohamed Askar A With A Long Display Name",
  bio: "Senior Frontend Developer and AI Engineer building agents, MCP tools, RAG systems and open source in public from Chennai",
  createdAt: "2021-01-01T00:00:00Z",
  avatarDataUri: null,
  followers: 12345,
  following: 123,
  gists: 0,
  organizations: 0,
  totals: {
    commits: 12345,
    prsOpened: 1234,
    prsMerged: 1234,
    reviews: 1234,
    issues: 1234,
    ownedRepos: 123,
    contributedTo: 45,
    discussionAnswers: 0,
    starsEarned: 12345,
    forksEarned: 6789,
    restrictedContributions: 0,
  },
  streak: {
    current: 123,
    currentStart: null,
    longest: 456,
    longestStart: null,
    longestEnd: null,
    totalContributions: 12345,
    activeDays: 1234,
    busiestDay: null,
  },
  years: [
    { year: 2025, total: 1234, days: Array.from({ length: 365 }, (_, i) => i % 7) },
    { year: 2026, total: 2345, days: Array.from({ length: 365 }, (_, i) => i % 9) },
  ],
  languages: [
    { name: "Jupyter Notebook", color: "#DA5B0B", bytes: 9000 },
    { name: "TypeScript", color: "#3178c6", bytes: 8000 },
  ],
  topRepos: [longRepo],
  fetchedAt: "2026-12-22T00:00:00Z",
  source: "public_pool",
} as unknown as GithubSnapshot;

/** Parse <text> elements and assert estimated bounds stay in the viewBox. */
function assertTextInsideViewBox(svg: string) {
  const viewBox = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
  expect(viewBox).not.toBeNull();
  const width = Number(viewBox![1]);
  const height = Number(viewBox![2]);
  const texts = svg.matchAll(
    /<text x="([\d.]+)" y="([\d.]+)"[^>]*font-size="([\d.]+)"[^>]*font-weight="([\d\w]+)"[^>]*text-anchor="(\w+)"[^>]*>([^<]*)<\/text>/g,
  );
  for (const m of texts) {
    const [, xs, ys, fs, fw, anchor, content] = m;
    const x = Number(xs);
    const y = Number(ys);
    const w = estimateTextWidth(content!, Number(fs), fw);
    const left = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w : x;
    const right = anchor === "middle" ? x + w / 2 : anchor === "end" ? x : x + w;
    expect(left, `"${content}" left edge`).toBeGreaterThanOrEqual(-1);
    expect(right, `"${content}" right edge`).toBeLessThanOrEqual(width + 1);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(height + 1);
  }
}

describe("card layout with long text and large numbers", () => {
  it("fitText and wrapText respect pixel budgets", () => {
    expect(estimateTextWidth(fitText("Issues (public total)", 108, 10), 10)).toBeLessThanOrEqual(
      108,
    );
    for (const line of wrapText(snapshot.bio!, 447, 12, 2)) {
      expect(estimateTextWidth(line, 12)).toBeLessThanOrEqual(447);
    }
  });

  const ids: CardId[] = [
    "overview",
    "banner",
    "repo",
    "languages",
    "constellation",
    "achievements",
    "almanac",
  ];
  for (const id of ids) {
    it(`${id} keeps text inside its viewBox`, () => {
      const svg = CARD_RENDERERS[id]({
        snapshot,
        theme: resolveTheme("obsidian"),
        params: CARD_PARAM_SCHEMAS[id].parse({ user: "askarthemasss", show_rank: "1" }),
        now: new Date("2026-12-22T00:00:00Z"),
      });
      assertTextInsideViewBox(svg);
    });
  }

  it("overview rank does not overlap the stats grid", () => {
    const svg = CARD_RENDERERS.overview({
      snapshot,
      theme: resolveTheme("obsidian"),
      params: CARD_PARAM_SCHEMAS.overview.parse({ user: "askarthemasss", show_rank: "1" }),
      now: new Date("2026-12-22T00:00:00Z"),
    });
    // Rank badge is centred in its reserved column at x=424.
    expect(svg).toContain('x="424"');
    expect(svg).not.toContain("Issues (public total)");
  });

  it("wrapText fits a single oversized word on every line", () => {
    const lines = wrapText(`https://example.com/${"a".repeat(85)} developer`, 447, 12, 2);
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(estimateTextWidth(line, 12)).toBeLessThanOrEqual(447);
    }
  });
});
