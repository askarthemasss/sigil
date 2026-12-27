import { GITHUB_LOGIN_RE } from "@sigil/core";
import type { ExportFormat } from "../types.js";

const extensions: Record<ExportFormat, string> = { markdown: "md", html: "html", url: "txt" };

export function createSnippetDownload(
  user: string,
  cardCount: number,
  format: ExportFormat,
  snippet: string,
): { filename: string; content: string } | null {
  if (!GITHUB_LOGIN_RE.test(user) || cardCount <= 0 || !snippet) return null;
  return { filename: `sigil-${user}.${extensions[format]}`, content: snippet };
}
