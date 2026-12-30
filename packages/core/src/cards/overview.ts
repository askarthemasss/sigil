import type { CardRenderer } from "../types.js";
import type { OverviewParams } from "../params.js";
import { SvgBuilder } from "../svg/builder.js";
import { measuredMetric, metricDisplay } from "../stats/metric-coverage.js";
import { computeRank } from "../stats/rank.js";
import { fitFontSize, fitText } from "../svg/text-fit.js";

export const renderOverview: CardRenderer<OverviewParams> = ({ snapshot, theme, params }) => {
  const rank = computeRank(snapshot);
  const animate = params.animate === "1";
  const r = params.radius ?? theme.radius;

  const b = new SvgBuilder({
    width: 495,
    height: 195,
    theme,
    animate,
    radius: r,
    border: params.hide_border !== "1",
  }).open();

  // Title
  b.text({
    x: 24,
    y: 38,
    content: fitText(snapshot.name ?? snapshot.login, 447, 16, 600),
    fontSize: 16,
    fontWeight: 600,
    fill: theme.colors.text,
  });
  b.text({
    x: 24,
    y: 56,
    content: fitText(`@${snapshot.login}`, 447, 11),
    fontSize: 11,
    fill: theme.colors.textMuted,
  });

  // Stats grid
  const stats: [string, string | number][] = [
    metricDisplay(snapshot, "commits", "Commits"),
    metricDisplay(snapshot, "prsOpened", "PRs"),
    metricDisplay(snapshot, "issues", "Issues"),
    metricDisplay(snapshot, "reviews", "Reviews"),
    ["Stars", snapshot.totals.starsEarned.toLocaleString()],
    ["Repos", snapshot.totals.ownedRepos.toString()],
  ];

  // Reserve a right-hand column for the rank badge so long scoped labels
  // ("Issues (public total)") can never run underneath it.
  const showRank = params.show_rank === "1";
  const gridRight = showRank ? 372 : 471;
  const colW = (gridRight - 24) / 3;
  stats.forEach(([label, value], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 24 + col * colW;
    const y = 90 + row * 44;
    b.text({
      x,
      y,
      content: fitText(String(value), colW - 8, 18, 600),
      fontSize: 18,
      fontWeight: 600,
      fill: theme.colors.accent,
    });
    // Shrink long scoped labels before truncating so the scope stays readable.
    const labelSize = fitFontSize(label, colW - 8, 10);
    b.text({
      x,
      y: y + 16,
      content: fitText(label, colW - 8, labelSize),
      fontSize: labelSize,
      fill: theme.colors.textMuted,
    });
  });

  // Rank badge (right side)
  if (showRank) {
    b.text({
      x: 424,
      y: 108,
      content: fitText(rank.tier.toUpperCase(), 92, 11, 700),
      fontSize: 11,
      fontWeight: 700,
      fill: theme.colors.accent2,
      anchor: "middle",
    });
    b.text({
      x: 424,
      y: 120,
      content: (["commits", "prsOpened", "reviews", "issues"] as const).some(
        (key) => measuredMetric(snapshot, key) === null,
      )
        ? "partial rank"
        : "rank",
      fontSize: 9,
      fill: theme.colors.textMuted,
      anchor: "middle",
    });
  }

  return b.build();
};
