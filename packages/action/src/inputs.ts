/** GitHub Actions runner uses uppercase input names, replacing spaces only. */
export function readActionInput(name: string, env: Record<string, string | undefined>): string {
  return (env[`INPUT_${name.replace(/ /g, "_").toUpperCase()}`] ?? "").trim();
}
