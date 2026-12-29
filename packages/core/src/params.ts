import { z } from "zod";
import { CommonParamsSchema, type CardId } from "./types.js";

// ---------------------------------------------------------------------------
// Per-card param schemas (extend CommonParamsSchema)
// ---------------------------------------------------------------------------

export const OverviewParamsSchema = CommonParamsSchema.extend({
  show_rank: z.enum(["0", "1"]).default("1"),
  show_icons: z.enum(["0", "1"]).default("1"),
  count_private: z.enum(["0", "1"]).default("0"),
});

export const StreakParamsSchema = CommonParamsSchema.extend({
  date_format: z.string().max(20).optional(),
  hide_current_streak: z.enum(["0", "1"]).default("0"),
  hide_longest_streak: z.enum(["0", "1"]).default("0"),
});

export const LanguagesParamsSchema = CommonParamsSchema.extend({
  layout: z.enum(["bar", "donut", "compact"]).default("bar"),
  langs_count: z.coerce.number().int().min(1).max(20).default(8),
  hide: z
    .string()
    .optional()
    .transform((v) =>
      v
        ? v
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
    ),
  size_weight: z.coerce.number().min(0).max(1).default(0.5),
  count_weight: z.coerce.number().min(0).max(1).default(0.5),
}).refine((p) => p.size_weight + p.count_weight > 0, {
  path: ["size_weight"],
  message: "At least one language weight must be positive",
});

export const HeatmapParamsSchema = CommonParamsSchema.extend({
  weeks: z.coerce.number().int().min(12).max(52).default(26),
  show_month_labels: z.enum(["0", "1"]).default("1"),
});

export const SkylineParamsSchema = CommonParamsSchema.extend({
  year: z.coerce.number().int().min(2008).optional(),
});

export const ActivityParamsSchema = CommonParamsSchema.extend({
  weeks: z.coerce.number().int().min(4).max(52).default(12),
  show_dots: z.enum(["0", "1"]).default("0"),
});

export const AchievementsParamsSchema = CommonParamsSchema.extend({
  show_unearned: z.enum(["0", "1"]).default("1"),
  cols: z.coerce.number().int().min(1).max(4).default(3),
});

export const RepoParamsSchema = CommonParamsSchema.extend({
  repo: z.string().trim().transform((value) => value || undefined).optional(),
  show_description: z.enum(["0", "1"]).default("1"),
  show_stats: z.enum(["0", "1"]).default("1"),
});

export const BannerParamsSchema = CommonParamsSchema.extend({
  show_avatar: z.enum(["0", "1"]).default("1"),
  tagline: z.string().max(120).optional(),
});

export const RhythmDialParamsSchema = CommonParamsSchema.extend({
  show_values: z.enum(["0", "1"]).default("1"),
});

export const PinnedLedgerParamsSchema = CommonParamsSchema.extend({
  repos_count: z.coerce.number().int().min(1).max(8).default(5),
});

export const AlmanacParamsSchema = CommonParamsSchema.extend({
  year: z.coerce.number().int().min(2008).optional(),
});

export const ConstellationParamsSchema = CommonParamsSchema.extend({
  repos_count: z.coerce.number().int().min(3).max(12).default(8),
  show_labels: z.enum(["0", "1"]).default("1"),
});

export const OssImpactParamsSchema = CommonParamsSchema.extend({orgs_count: z.coerce.number().int().min(1).max(8).default(6)});

export const ContributionMixParamsSchema = CommonParamsSchema;

export const PunchcardParamsSchema = CommonParamsSchema.extend({utc_offset: z.coerce.number().min(-12).max(14).default(5.5), tz_label: z.string().max(20).default("IST")});

export const LanguageTrendParamsSchema = CommonParamsSchema;

export const CircadianParamsSchema = CommonParamsSchema.extend({utc_offset: z.coerce.number().min(-12).max(14).default(5.5), tz_label: z.string().max(20).default("IST")});

export const MonthlyYoyParamsSchema = CommonParamsSchema;

export const StarsGrowthParamsSchema = CommonParamsSchema;

export const StarsForksScatterParamsSchema = CommonParamsSchema;

export const RepoBubbleMapParamsSchema = CommonParamsSchema;

export const TopicRadarParamsSchema = CommonParamsSchema;

export const LanguageRepoMatrixParamsSchema = CommonParamsSchema;

export const ReleaseCadenceParamsSchema = CommonParamsSchema;

export const RepoHealthParamsSchema = CommonParamsSchema;

export const FollowerGrowthParamsSchema = CommonParamsSchema;
export const CommitSizeHistogramParamsSchema = CommonParamsSchema;
export const CodeChurnParamsSchema = CommonParamsSchema;
export const PrCycleTimeParamsSchema = CommonParamsSchema;
export const IssueFlowParamsSchema = CommonParamsSchema;

/**
 * Schema for each card kind. The render route validates with the matching
 * schema so defaults, numeric coercion, and list transforms actually apply.
 */
export const CARD_PARAM_SCHEMAS = {
  overview: OverviewParamsSchema,
  streak: StreakParamsSchema,
  languages: LanguagesParamsSchema,
  heatmap: HeatmapParamsSchema,
  skyline: SkylineParamsSchema,
  activity: ActivityParamsSchema,
  achievements: AchievementsParamsSchema,
  repo: RepoParamsSchema,
  "rhythm-dial": RhythmDialParamsSchema,
  "pinned-ledger": PinnedLedgerParamsSchema,
  almanac: AlmanacParamsSchema,
  constellation: ConstellationParamsSchema,
  "oss-impact": OssImpactParamsSchema,
  "contribution-mix": ContributionMixParamsSchema,
  "punchcard": PunchcardParamsSchema,
  "language-trend": LanguageTrendParamsSchema,
  "circadian": CircadianParamsSchema,
  "monthly-yoy": MonthlyYoyParamsSchema,
  "stars-growth": StarsGrowthParamsSchema,
  "stars-forks-scatter": StarsForksScatterParamsSchema,
  "repo-bubble-map": RepoBubbleMapParamsSchema,
  "topic-radar": TopicRadarParamsSchema,
  "language-repo-matrix": LanguageRepoMatrixParamsSchema,
  "release-cadence": ReleaseCadenceParamsSchema,
  "repo-health": RepoHealthParamsSchema,
  "follower-growth": FollowerGrowthParamsSchema,
  "commit-size-histogram": CommitSizeHistogramParamsSchema,
  "code-churn": CodeChurnParamsSchema,
  "pr-cycle-time": PrCycleTimeParamsSchema,
  "issue-flow": IssueFlowParamsSchema,
  banner: BannerParamsSchema,
} as const satisfies Record<CardId, z.ZodTypeAny>;

export type OverviewParams = z.infer<typeof OverviewParamsSchema>;
export type StreakParams = z.infer<typeof StreakParamsSchema>;
export type LanguagesParams = z.infer<typeof LanguagesParamsSchema>;
export type HeatmapParams = z.infer<typeof HeatmapParamsSchema>;
export type SkylineParams = z.infer<typeof SkylineParamsSchema>;
export type ActivityParams = z.infer<typeof ActivityParamsSchema>;
export type AchievementsParams = z.infer<typeof AchievementsParamsSchema>;
export type RepoParams = z.infer<typeof RepoParamsSchema>;
export type BannerParams = z.infer<typeof BannerParamsSchema>;
export type RhythmDialParams = z.infer<typeof RhythmDialParamsSchema>;
export type PinnedLedgerParams = z.infer<typeof PinnedLedgerParamsSchema>;
export type AlmanacParams = z.infer<typeof AlmanacParamsSchema>;
export type ConstellationParams = z.infer<typeof ConstellationParamsSchema>;
export type OssImpactParams = z.infer<typeof OssImpactParamsSchema>;
export type ContributionMixParams = z.infer<typeof ContributionMixParamsSchema>;
export type PunchcardParams = z.infer<typeof PunchcardParamsSchema>;
export type LanguageTrendParams = z.infer<typeof LanguageTrendParamsSchema>;
export type CircadianParams = z.infer<typeof CircadianParamsSchema>;
export type MonthlyYoyParams = z.infer<typeof MonthlyYoyParamsSchema>;
export type StarsGrowthParams = z.infer<typeof StarsGrowthParamsSchema>;
export type StarsForksScatterParams = z.infer<typeof StarsForksScatterParamsSchema>;
export type RepoBubbleMapParams = z.infer<typeof RepoBubbleMapParamsSchema>;
export type TopicRadarParams = z.infer<typeof TopicRadarParamsSchema>;
export type LanguageRepoMatrixParams = z.infer<typeof LanguageRepoMatrixParamsSchema>;
export type ReleaseCadenceParams = z.infer<typeof ReleaseCadenceParamsSchema>;
export type RepoHealthParams = z.infer<typeof RepoHealthParamsSchema>;
export type FollowerGrowthParams = z.infer<typeof FollowerGrowthParamsSchema>;
export type CommitSizeHistogramParams = z.infer<typeof CommitSizeHistogramParamsSchema>;
export type CodeChurnParams = z.infer<typeof CodeChurnParamsSchema>;
export type PrCycleTimeParams = z.infer<typeof PrCycleTimeParamsSchema>;
export type IssueFlowParams = z.infer<typeof IssueFlowParamsSchema>;
