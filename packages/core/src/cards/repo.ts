import type { CardRenderer, RepoStat } from "../types.js";
import type { RepoParams } from "../params.js";
import { SvgBuilder } from "../svg/builder.js";
import { escapeXml } from "../svg/escape.js";
import { fitText, wrapText } from "../svg/text-fit.js";

export const renderRepo: CardRenderer<RepoParams> = ({ snapshot, theme, params }) => {
  const animate = params.animate === "1";
  const r = params.radius ?? theme.radius;
  const showDesc = params.show_description === "1";
  const showStats = params.show_stats === "1";

  // Find target repository
  let targetRepo: RepoStat | undefined;
  if (params.repo) {
    const q = params.repo.toLowerCase();
    targetRepo = snapshot.topRepos.find((rp) => {
      const full = rp.nameWithOwner.toLowerCase();
      return full === q || full.endsWith(`/${q}`);
    });
  }
  if (!params.repo && snapshot.topRepos.length > 0) {
    targetRepo = snapshot.topRepos[0];
  }

  const width = 400;
  const height = 195;
  const b = new SvgBuilder({
    width,
    height,
    theme,
    animate,
    radius: r,
    border: params.hide_border !== "1",
  }).open();

  if (!targetRepo) {
    b.text({ x: 24, y: 38, content: "Repository unavailable", fontSize: 14, fontWeight: 600 });
    if (params.repo) {
      b.text({ x: 24, y: 64, content: fitText(params.repo, width - 48, 11), fontSize: 11 });
      b.text({
        x: 24,
        y: 88,
        content: "Not in the cached top 30 owned repositories.",
        fontSize: 11,
        fill: theme.colors.textMuted,
      });
    } else {
      b.text({
        x: 24,
        y: 64,
        content: "No repositories available in this snapshot.",
        fontSize: 11,
        fill: theme.colors.textMuted,
      });
    }
    return b.build();
  }
  const repo = targetRepo;

  // Book/Repo icon (SVG path)
  b.raw(
    `<svg x="24" y="24" width="18" height="18" viewBox="0 0 16 16" fill="${escapeXml(
      theme.colors.accent,
    )}"><path d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h6.5a.25.25 0 0 1 .25.25v1a.25.25 0 0 1-.25.25h-6.5a.25.25 0 0 1-.25-.25Z"/></svg>`,
  );

  // Repo Title
  b.text({
    x: 48,
    y: 38,
    content: fitText(repo.nameWithOwner, width - 48 - (repo.isArchived ? 84 : 24), 14, 600),
    fontSize: 14,
    fontWeight: 600,
    fill: theme.colors.accent,
  });

  if (repo.isArchived) {
    b.raw(
      `<rect x="${width - 78}" y="24" width="54" height="18" rx="9" fill="${escapeXml(
        theme.colors.bgAlt,
      )}" stroke="${escapeXml(theme.colors.border)}" stroke-width="1"/>`,
    );
    b.text({
      x: width - 51,
      y: 36,
      content: "Public archive",
      fontSize: 8,
      fill: theme.colors.textMuted,
      anchor: "middle",
    });
  }

  // Description
  if (showDesc && repo.description) {
    wrapText(repo.description, width - 48, 11, 3).forEach((line, i) => {
      b.text({ x: 24, y: 68 + i * 15, content: line, fontSize: 11, fill: theme.colors.textMuted });
    });
  }

  // Language & Stats Footer
  if (showStats) {
    let currX = 24;
    const footerY = 155;

    // Primary language
    if (repo.language) {
      const langColor = repo.language.color ?? theme.colors.accent;
      b.raw(`<circle cx="${currX + 5}" cy="${footerY - 4}" r="5" fill="${escapeXml(langColor)}"/>`);
      b.text({
        x: currX + 16,
        y: footerY,
        content: fitText(repo.language.name, 130, 11),
        fontSize: 11,
        fill: theme.colors.text,
      });
      currX += Math.min(130, repo.language.name.length * 7) + 36;
    }

    // Stars
    b.text({
      x: currX,
      y: footerY,
      content: `★ ${repo.stars.toLocaleString()}`,
      fontSize: 11,
      fill: theme.colors.textMuted,
    });
    currX += String(repo.stars).length * 8 + 36;

    // Forks
    b.text({
      x: currX,
      y: footerY,
      content: `⑂ ${repo.forks.toLocaleString()}`,
      fontSize: 11,
      fill: theme.colors.textMuted,
    });
  }

  return b.build();
};
