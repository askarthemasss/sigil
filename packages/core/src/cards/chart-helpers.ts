import type { CardRenderInput, Theme } from "../types.js";
import { SvgBuilder } from "../svg/builder.js";
import { escapeXml } from "../svg/escape.js";
import { fitText } from "../svg/text-fit.js";

export const CHART_W = 495;
export const CHART_H = 260;

export function openChart(input: CardRenderInput<any>, title: string, subtitle: string) {
  const { theme, params } = input;
  const b = new SvgBuilder({
    width: CHART_W,
    height: CHART_H,
    theme,
    animate: params.animate === "1",
    radius: params.radius ?? theme.radius,
    border: params.hide_border !== "1",
  }).open();
  b.text({
    x: 24,
    y: 34,
    content: fitText(title, 250, 15, 600),
    fontSize: 15,
    fontWeight: 600,
    fill: theme.colors.text,
  });
  b.text({
    x: CHART_W - 24,
    y: 34,
    content: fitText(subtitle, 200, 11),
    fontSize: 11,
    fill: theme.colors.textMuted,
    anchor: "end",
  });
  return b;
}

export function unavailable(b: SvgBuilder, theme: Theme, message: string): string {
  b.text({
    x: CHART_W / 2,
    y: 128,
    content: fitText(message, CHART_W - 48, 13),
    fontSize: 13,
    fill: theme.colors.textMuted,
    anchor: "middle",
  });
  b.text({
    x: CHART_W / 2,
    y: 150,
    content: "Data unavailable in this snapshot — refresh to collect it.",
    fontSize: 10,
    fill: theme.colors.textMuted,
    anchor: "middle",
  });
  return b.build();
}

export function palette(theme: Theme): string[] {
  const c = theme.colors;
  return [c.accent, c.accent2, c.success, c.warning, c.danger, c.textMuted];
}

export function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

export function monthLabel(ym: string): string {
  const names = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const m = Number(ym.slice(5, 7));
  return names[m - 1] ?? ym;
}

export function footnote(b: SvgBuilder, theme: Theme, text: string) {
  b.text({
    x: 24,
    y: CHART_H - 14,
    content: fitText(text, CHART_W - 48, 9),
    fontSize: 9,
    fill: theme.colors.textMuted,
  });
}

export function axisLine(b: SvgBuilder, theme: Theme, x1: number, y: number, x2: number) {
  b.raw(
    `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${escapeXml(theme.colors.border)}" stroke-width="1"/>`,
  );
}

export function safeColor(color: string | null | undefined, fallback: string): string {
  return color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : fallback;
}

export function truncate(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

export function fitLabel(
  s: string,
  maxWidth: number,
  fontSize: number,
  fontWeight: string | number = 400,
): string {
  return fitText(s, maxWidth, fontSize, fontWeight);
}
