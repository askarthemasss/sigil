/** Public surface of @sigil/core */

export * from "./brand.js";
export * from "./color.js";
export * from "./types.js";
export * from "./params.js";

// Stats modules
export * from "./stats/rank.js";
export * from "./stats/streak.js";
export * from "./stats/achievements-defs.js";
export * from "./stats/metric-coverage.js";
export * from "./stats/languages.js";

// SVG builder and helpers
export * from "./svg/builder.js";
export * from "./svg/escape.js";
export * from "./svg/animations.js";

// Themes
export * from "./themes/index.js";

// GitHub
export * from "./github/queries.js";
export * from "./github/normalize.js";
export * from "./github/extended.js";

// Card renderers
export { renderOverview } from "./cards/overview.js";
export { renderStreak } from "./cards/streak.js";
export { renderLanguages } from "./cards/languages.js";
export { renderHeatmap } from "./cards/heatmap.js";
export { renderSkyline } from "./cards/skyline.js";
export { renderActivity } from "./cards/activity.js";
export { renderAchievements } from "./cards/achievements.js";
export { renderRepo } from "./cards/repo.js";
export { renderRhythmDial } from "./cards/rhythm-dial.js";
export { renderPinnedLedger } from "./cards/pinned-ledger.js";
export { renderAlmanac } from "./cards/almanac.js";
export { renderConstellation } from "./cards/constellation.js";
export { renderOssImpact } from "./cards/oss-impact.js";
export { renderContributionMix } from "./cards/contribution-mix.js";
export { renderPunchcard } from "./cards/punchcard.js";
export { renderLanguageTrend } from "./cards/language-trend.js";
export { renderCircadian } from "./cards/circadian.js";
export { renderMonthlyYoy } from "./cards/monthly-yoy.js";
export { renderStarsGrowth } from "./cards/stars-growth.js";
export { renderStarsForksScatter } from "./cards/stars-forks-scatter.js";
export { renderRepoBubbleMap } from "./cards/repo-bubble-map.js";
export { renderTopicRadar } from "./cards/topic-radar.js";
export { renderLanguageRepoMatrix } from "./cards/language-repo-matrix.js";
export { renderReleaseCadence } from "./cards/release-cadence.js";
export { renderRepoHealth } from "./cards/repo-health.js";
export { renderFollowerGrowth } from "./cards/follower-growth.js";
export { renderCommitSizeHistogram } from "./cards/commit-size-histogram.js";
export { renderCodeChurn } from "./cards/code-churn.js";
export { renderPrCycleTime } from "./cards/pr-cycle-time.js";
export { renderIssueFlow } from "./cards/issue-flow.js";
export { renderBanner } from "./cards/banner.js";

import type { CardId, CardRenderer } from "./types.js";
import { renderOverview } from "./cards/overview.js";
import { renderStreak } from "./cards/streak.js";
import { renderLanguages } from "./cards/languages.js";
import { renderHeatmap } from "./cards/heatmap.js";
import { renderSkyline } from "./cards/skyline.js";
import { renderActivity } from "./cards/activity.js";
import { renderAchievements } from "./cards/achievements.js";
import { renderRepo } from "./cards/repo.js";
import { renderRhythmDial } from "./cards/rhythm-dial.js";
import { renderPinnedLedger } from "./cards/pinned-ledger.js";
import { renderAlmanac } from "./cards/almanac.js";
import { renderConstellation } from "./cards/constellation.js";
import { renderOssImpact } from "./cards/oss-impact.js";
import { renderContributionMix } from "./cards/contribution-mix.js";
import { renderPunchcard } from "./cards/punchcard.js";
import { renderLanguageTrend } from "./cards/language-trend.js";
import { renderCircadian } from "./cards/circadian.js";
import { renderMonthlyYoy } from "./cards/monthly-yoy.js";
import { renderStarsGrowth } from "./cards/stars-growth.js";
import { renderStarsForksScatter } from "./cards/stars-forks-scatter.js";
import { renderRepoBubbleMap } from "./cards/repo-bubble-map.js";
import { renderTopicRadar } from "./cards/topic-radar.js";
import { renderLanguageRepoMatrix } from "./cards/language-repo-matrix.js";
import { renderReleaseCadence } from "./cards/release-cadence.js";
import { renderRepoHealth } from "./cards/repo-health.js";
import { renderFollowerGrowth } from "./cards/follower-growth.js";
import { renderCommitSizeHistogram } from "./cards/commit-size-histogram.js";
import { renderCodeChurn } from "./cards/code-churn.js";
import { renderPrCycleTime } from "./cards/pr-cycle-time.js";
import { renderIssueFlow } from "./cards/issue-flow.js";
import { renderBanner } from "./cards/banner.js";

export const CARD_RENDERERS: Record<CardId, CardRenderer<any>> = {
  overview: renderOverview,
  streak: renderStreak,
  languages: renderLanguages,
  heatmap: renderHeatmap,
  skyline: renderSkyline,
  activity: renderActivity,
  achievements: renderAchievements,
  repo: renderRepo,
  "rhythm-dial": renderRhythmDial,
  "pinned-ledger": renderPinnedLedger,
  almanac: renderAlmanac,
  constellation: renderConstellation,
  "oss-impact": renderOssImpact,
  "contribution-mix": renderContributionMix,
  "punchcard": renderPunchcard,
  "language-trend": renderLanguageTrend,
  "circadian": renderCircadian,
  "monthly-yoy": renderMonthlyYoy,
  "stars-growth": renderStarsGrowth,
  "stars-forks-scatter": renderStarsForksScatter,
  "repo-bubble-map": renderRepoBubbleMap,
  "topic-radar": renderTopicRadar,
  "language-repo-matrix": renderLanguageRepoMatrix,
  "release-cadence": renderReleaseCadence,
  "repo-health": renderRepoHealth,
  "follower-growth": renderFollowerGrowth,
  "commit-size-histogram": renderCommitSizeHistogram,
  "code-churn": renderCodeChurn,
  "pr-cycle-time": renderPrCycleTime,
  "issue-flow": renderIssueFlow,
  banner: renderBanner,
};
