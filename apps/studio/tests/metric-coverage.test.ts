import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchLiveProfile } from "../src/services/github-rest.js";
import { computeAchievements } from "@sigil/core";

afterEach(() => vi.unstubAllGlobals());

function stubFetch(
  failMetrics = false,
  oneFailed = false,
  commitBody: unknown = { total_count: 0 },
  repoPages?: readonly unknown[],
) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request) => {
      const url = new URL(
        typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
      );
      const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
      if (url.hostname === "github-contributions-api.jogruber.de")
        return json({ total: {}, contributions: [] });
      if (url.hostname !== "api.github.com") throw new Error("Unexpected fixture request");
      if (url.pathname === "/users/fixture")
        return json({
          id: 1,
          login: "fixture",
          name: null,
          bio: null,
          created_at: "2020-01-01T00:00:00Z",
          avatar_url: "",
          followers: 0,
          following: 0,
          public_repos: 1,
          public_gists: 0,
        });
      if (url.pathname === "/users/fixture/repos" && repoPages) {
        const page = Number(url.searchParams.get("page") ?? "1");
        const body = repoPages[page - 1];
        const response = body instanceof Response ? body : json(body);
        if (page === 1 && repoPages.length > 1) {
          response.headers.set(
            "link",
            '<https://api.github.com/users/fixture/repos?page=2>; rel="next", <https://api.github.com/users/fixture/repos?page=2>; rel="last"',
          );
        }
        return response;
      }
      if (url.pathname === "/users/fixture/repos")
        return json([
          {
            full_name: "fixture/demo",
            description: null,
            stargazers_count: 0,
            forks_count: 0,
            language: null,
            pushed_at: "2024-01-01T00:00:00Z",
            archived: false,
            fork: false,
          },
        ]);
      if (url.pathname === "/users/fixture/events/public") return json([], failMetrics ? 503 : 200);
      if (url.pathname === "/users/fixture/orgs") return json([]);
      if (url.pathname === "/search/issues") {
        if (oneFailed && url.searchParams.get("q")?.startsWith("is:pr is:merged")) return json({});
        return failMetrics ? json({}, 503) : json({ total_count: 0 });
      }
      if (url.pathname === "/search/commits") return json(commitBody, failMetrics ? 503 : 200);
      throw new Error(`Unexpected path ${url.pathname}`);
    }),
  );
}

describe("REST counter coverage", () => {
  it("labels successful zero metrics as bounded samples, not missing", async () => {
    stubFetch();
    const snapshot = await fetchLiveProfile("fixture");
    expect(snapshot.metricCoverage).toEqual({
      commits: "owned-repo-sample",
      reviews: "recent-public-events",
      discussionAnswers: "unavailable",
      prsOpened: "public-total",
      prsMerged: "public-total",
      issues: "public-total",
    });
    const states = computeAchievements(snapshot);
    expect(states.find((state) => state.id === "commit-marathoner")?.value).toBe(0);
    expect(states.find((state) => state.id === "code-reviewer")?.value).toBe(0);
    expect(states.find((state) => state.id === "galaxy-brain")?.value).toBeNull();
  });

  it("keeps a partial profile while reporting failed metrics as unavailable", async () => {
    stubFetch(true);
    const snapshot = await fetchLiveProfile("fixture");
    expect(snapshot.metricCoverage).toEqual({
      commits: "unavailable",
      reviews: "unavailable",
      discussionAnswers: "unavailable",
      prsOpened: "unavailable",
      prsMerged: "unavailable",
      issues: "unavailable",
    });
    const states = computeAchievements(snapshot);
    expect(states.find((state) => state.id === "pull-shark")?.value).toBeNull();
    expect(states.find((state) => state.id === "commit-marathoner")?.value).toBeNull();
    expect(states.find((state) => state.id === "code-reviewer")?.value).toBeNull();
  });
});

it("keeps independent successful zero searches when a merged-PR count is malformed", async () => {
  stubFetch(false, true);
  const snapshot = await fetchLiveProfile("fixture");
  expect(snapshot.metricCoverage).toMatchObject({
    prsOpened: "public-total",
    prsMerged: "unavailable",
    issues: "public-total",
  });
  expect(computeAchievements(snapshot).find((state) => state.id === "pull-shark")?.value).toBe(0);
});

it.each([
  { total_count: 125, incomplete_results: true },
  { total_count: -1 },
  { total_count: 1.5 },
])("does not label an incomplete or invalid commit search as measured: %j", async (body) => {
  stubFetch(false, false, body);
  const snapshot = await fetchLiveProfile("fixture");
  expect(snapshot.metricCoverage?.commits).toBe("unavailable");
  expect(
    computeAchievements(snapshot).find((state) => state.id === "commit-marathoner")?.value,
  ).toBeNull();
});

it("does not report a malformed repository response as a real empty profile", async () => {
  stubFetch(false, false, { total_count: 0 }, [{ unexpected: "not a list" }]);
  await expect(fetchLiveProfile("fixture")).rejects.toMatchObject({
    kind: "upstream",
    message: expect.stringContaining("invalid repository list"),
  });
});

it("does not confirm partial totals if a later repository page is malformed", async () => {
  stubFetch(false, false, { total_count: 0 }, [
    [
      {
        full_name: "fixture/demo",
        description: null,
        stargazers_count: 3,
        forks_count: 0,
        language: "TypeScript",
        pushed_at: "2024-01-01T00:00:00Z",
        archived: false,
        fork: false,
      },
    ],
    { unexpected: "not a list" },
  ]);
  await expect(fetchLiveProfile("fixture")).rejects.toMatchObject({
    kind: "upstream",
    message: expect.stringContaining("invalid repository list"),
  });
});

it("preserves a genuinely empty repository list", async () => {
  stubFetch(false, false, { total_count: 0 }, [[]]);
  const snapshot = await fetchLiveProfile("fixture");
  expect(snapshot.totals.ownedRepos).toBe(0);
  expect(snapshot.topRepos).toEqual([]);
  expect(snapshot.topReposAvailable).toBe(true);
});

it("reports malformed repository JSON as a typed upstream error", async () => {
  stubFetch(false, false, { total_count: 0 }, [new Response("not JSON")]);
  await expect(fetchLiveProfile("fixture")).rejects.toMatchObject({
    kind: "upstream",
    message: expect.stringContaining("invalid repository JSON"),
  });
});
