/**
 * Extended snapshot data for the chart cards (batch 1-3).
 * One extra GraphQL round trip; failures degrade to `extended: undefined`
 * and every chart card renders an honest unavailable state.
 */
import type { GithubExtended } from "../types.js";

function monthStart(now: Date, offset: number): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
}
function iso(d: Date): string { return d.toISOString(); }
function ym(d: Date): string { return d.toISOString().slice(0, 7); }

/** Build the extended query; monthly contribution aliases cover 12 months. */
export function buildExtendedQuery(login: string, now: Date = new Date()) {
  const aliases: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const from = monthStart(now, i);
    const to = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1) - 1000);
    aliases.push(
      `m${11 - i}: contributionsCollection(from: "${iso(from)}", to: "${iso(to)}") {
        totalCommitContributions totalPullRequestContributions
        totalIssueContributions totalPullRequestReviewContributions }`,
    );
  }
  const query = /* GraphQL */ `
    query SigilExtended($login: String!, $ossQuery: String!, $prQuery: String!, $issueQuery: String!) {
      user(login: $login) {
        followers { totalCount }
        ${aliases.join("\n")}
        repositories(first: 30, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC,
                     orderBy: { field: STARGAZERS, direction: DESC }) {
          nodes {
            nameWithOwner createdAt pushedAt stargazerCount forkCount isArchived
            watchers { totalCount }
            primaryLanguage { name color }
            languages(first: 8, orderBy: { field: SIZE, direction: DESC }) {
              edges { size node { name color } }
            }
            repositoryTopics(first: 10) { nodes { topic { name } } }
            releases(first: 20, orderBy: { field: CREATED_AT, direction: DESC }) {
              nodes { publishedAt createdAt }
            }
            issues(states: OPEN) { totalCount }
            pullRequests(states: OPEN) { totalCount }
            licenseInfo { spdxId }
            stargazers(first: 100, orderBy: { field: STARRED_AT, direction: ASC }) {
              edges { starredAt }
            }
            defaultBranchRef {
              target { ... on Commit {
                statusCheckRollup { state }
                history(first: 30) { nodes { committedDate additions deletions } }
              } }
            }
          }
        }
      }
      oss: search(query: $ossQuery, type: ISSUE, first: 100) {
        issueCount
        nodes { ... on PullRequest { mergedAt repository { owner { login } } } }
      }
      prs: search(query: $prQuery, type: ISSUE, first: 100) {
        issueCount
        nodes { ... on PullRequest { createdAt mergedAt } }
      }
      issues: search(query: $issueQuery, type: ISSUE, first: 100) {
        issueCount
        nodes { ... on Issue { createdAt closedAt } }
      }
    }`;
  return {
    query,
    variables: {
      login,
      ossQuery: `author:${login} is:pr is:merged -user:${login}`,
      prQuery: `author:${login} is:pr is:merged`,
      issueQuery: `author:${login} is:issue`,
    },
  };
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Merge a follower observation into accumulated history (one point per day). */
export function mergeFollowerHistory(
  prev: { date: string; count: number }[] | undefined,
  now: Date,
  count: number,
): { date: string; count: number }[] {
  const day = now.toISOString().slice(0, 10);
  const history = (prev ?? []).filter((p) => p && typeof p.date === "string" && Number.isFinite(p.count));
  const existing = history.findIndex((p) => p.date === day);
  if (existing >= 0) history[existing] = { date: day, count };
  else history.push({ date: day, count });
  return history.sort((a, b) => a.date.localeCompare(b.date)).slice(-365);
}

export function normalizeExtended(
  raw: any,
  now: Date = new Date(),
  prevFollowerHistory?: { date: string; count: number }[],
): GithubExtended | undefined {
  const user = raw?.user;
  if (!user) return undefined;
  const ext: GithubExtended = {};

  // OSS impact: merged PRs grouped by owning org/user.
  const ossNodes: any[] = raw.oss?.nodes ?? [];
  const orgMap = new Map<string, number>();
  for (const n of ossNodes) {
    const org = n?.repository?.owner?.login;
    if (org) orgMap.set(org, (orgMap.get(org) ?? 0) + 1);
  }
  ext.ossImpact = {
    total: raw.oss?.issueCount ?? ossNodes.length,
    sampled: ossNodes.length,
    orgs: [...orgMap.entries()].map(([org, count]) => ({ org, count }))
      .sort((a, b) => b.count - a.count || a.org.localeCompare(b.org)),
  };

  // Monthly contribution mix (12 aliased collections).
  ext.monthlyMix = [];
  for (let i = 0; i < 12; i++) {
    const m = user[`m${i}`];
    if (!m) continue;
    ext.monthlyMix.push({
      month: ym(monthStart(now, 11 - i)),
      commits: m.totalCommitContributions ?? 0,
      prs: m.totalPullRequestContributions ?? 0,
      issues: m.totalIssueContributions ?? 0,
      reviews: m.totalPullRequestReviewContributions ?? 0,
    });
  }

  const repos: any[] = user.repositories?.nodes ?? [];
  ext.repoDetails = repos.map((r) => ({
    nameWithOwner: r.nameWithOwner,
    createdAt: r.createdAt, pushedAt: r.pushedAt,
    stars: r.stargazerCount ?? 0, forks: r.forkCount ?? 0,
    watchers: r.watchers?.totalCount ?? 0,
    language: r.primaryLanguage ? { name: r.primaryLanguage.name, color: r.primaryLanguage.color } : null,
    languages: (r.languages?.edges ?? []).map((e: any) => ({ name: e.node.name, color: e.node.color, bytes: e.size })),
    topics: (r.repositoryTopics?.nodes ?? []).map((t: any) => t.topic.name),
    openIssues: r.issues?.totalCount ?? 0,
    openPrs: r.pullRequests?.totalCount ?? 0,
    license: r.licenseInfo?.spdxId ?? null,
    ciState: r.defaultBranchRef?.target?.statusCheckRollup?.state ?? null,
    isArchived: Boolean(r.isArchived),
  }));

  // Commit sample: hours (UTC), sizes, monthly churn from recent history.
  const hours = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  const sizes: number[] = [];
  const churn = new Map<string, { additions: number; deletions: number }>();
  let commitCount = 0;
  for (const r of repos) {
    for (const c of r.defaultBranchRef?.target?.history?.nodes ?? []) {
      const d = new Date(c.committedDate);
      if (Number.isNaN(d.getTime())) continue;
      const hourRow = hours[d.getUTCDay()]!; const hh = d.getUTCHours(); hourRow[hh] = (hourRow[hh] ?? 0) + 1;
      sizes.push((c.additions ?? 0) + (c.deletions ?? 0));
      const key = ym(d);
      const entry = churn.get(key) ?? { additions: 0, deletions: 0 };
      entry.additions += c.additions ?? 0;
      entry.deletions += c.deletions ?? 0;
      churn.set(key, entry);
      commitCount++;
    }
  }
  ext.commitHoursUtc = hours;
  ext.commitSample = {
    count: commitCount, sizes,
    monthlyChurn: [...churn.entries()].map(([month, v]) => ({ month, ...v }))
      .sort((a, b) => a.month.localeCompare(b.month)).slice(-12),
  };

  // Language trend: repo language bytes bucketed by last-pushed quarter (approx).
  const quarters = new Map<string, Map<string, { color: string | null; bytes: number }>>();
  for (const r of repos) {
    const d = new Date(r.pushedAt);
    if (Number.isNaN(d.getTime())) continue;
    const q = `${d.getUTCFullYear()}-Q${Math.floor(d.getUTCMonth() / 3) + 1}`;
    const bucket = quarters.get(q) ?? new Map();
    for (const e of r.languages?.edges ?? []) {
      const cur = bucket.get(e.node.name) ?? { color: e.node.color, bytes: 0 };
      cur.bytes += e.size;
      bucket.set(e.node.name, cur);
    }
    quarters.set(q, bucket);
  }
  ext.languageTrend = [...quarters.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-8)
    .map(([quarter, langs]) => ({
      quarter,
      shares: [...langs.entries()].map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.bytes - a.bytes).slice(0, 6),
    }));

  // Stars timeline from sampled stargazer timestamps (first 100 per top repo).
  const starDates: string[] = [];
  let starsSampled = false;
  for (const r of repos) {
    const edges = r.stargazers?.edges ?? [];
    if ((r.stargazerCount ?? 0) > edges.length) starsSampled = true;
    for (const e of edges) if (e.starredAt) starDates.push(e.starredAt.slice(0, 10));
  }
  starDates.sort();
  ext.starsSampled = starsSampled;
  ext.starsTimeline = starDates.map((date, i) => ({ date, total: i + 1 }))
    .filter((p, i, arr) => i === arr.length - 1 || arr[i + 1]!.date !== p.date);

  ext.releases = repos.flatMap((r) =>
    (r.releases?.nodes ?? []).map((rel: any) => ({
      repo: r.nameWithOwner, date: (rel.publishedAt ?? rel.createdAt ?? "").slice(0, 10),
    })).filter((rel: any) => rel.date),
  ).sort((a, b) => a.date.localeCompare(b.date));

  // PR cycle time by merged month (sampled search, first 100).
  const cycle = new Map<string, number[]>();
  for (const n of raw.prs?.nodes ?? []) {
    if (!n?.createdAt || !n?.mergedAt) continue;
    const hoursOpen = (Date.parse(n.mergedAt) - Date.parse(n.createdAt)) / 3_600_000;
    if (!Number.isFinite(hoursOpen) || hoursOpen < 0) continue;
    const key = n.mergedAt.slice(0, 7);
    cycle.set(key, [...(cycle.get(key) ?? []), hoursOpen]);
  }
  ext.prCycle = [...cycle.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-12)
    .map(([month, values]) => ({ month, merged: values.length, medianHours: median(values) }));
  ext.prCycleSampled = (raw.prs?.issueCount ?? 0) > (raw.prs?.nodes?.length ?? 0);

  const flow = new Map<string, { opened: number; closed: number }>();
  for (const n of raw.issues?.nodes ?? []) {
    if (n?.createdAt) {
      const key = n.createdAt.slice(0, 7);
      const e = flow.get(key) ?? { opened: 0, closed: 0 }; e.opened++; flow.set(key, e);
    }
    if (n?.closedAt) {
      const key = n.closedAt.slice(0, 7);
      const e = flow.get(key) ?? { opened: 0, closed: 0 }; e.closed++; flow.set(key, e);
    }
  }
  ext.issueFlow = [...flow.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-12)
    .map(([month, v]) => ({ month, ...v }));
  ext.issueFlowSampled = (raw.issues?.issueCount ?? 0) > (raw.issues?.nodes?.length ?? 0);

  ext.followerHistory = mergeFollowerHistory(
    prevFollowerHistory, now, user.followers?.totalCount ?? 0,
  );
  return ext;
}
