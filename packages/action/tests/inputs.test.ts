import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readActionInput } from "../src/inputs.js";

describe("runner-provided inputs", () => {
  it("preserves hyphens in token and output directory inputs", () => {
    const env = {
      "INPUT_GITHUB-TOKEN": " synthetic ",
      "INPUT_OUTPUT-DIR": " cards ",
      INPUT_GITHUB_TOKEN: "wrong",
      INPUT_OUTPUT_DIR: "wrong",
    };
    expect(readActionInput("github-token", env)).toBe("synthetic");
    expect(readActionInput("output-dir", env)).toBe("cards");
  });

  it("returns blank optional inputs for the declared defaults", () => {
    expect(readActionInput("theme", {})).toBe("");
    expect(readActionInput("cards", { INPUT_CARDS: " " })).toBe("");
    expect(readActionInput("with space", { INPUT_WITH_SPACE: "ok" })).toBe("ok");
  });
});

it("the committed Action reaches a synthetic GraphQL call with runner inputs and defaults", () => {
  // Fail at the boundary before any real network access; require the exact
  // token from the runner-shaped environment and keep secrets out of the child.
  const fixture = `globalThis.fetch = async (_url, options) => {
    if (options.headers.Authorization !== "Bearer synthetic") throw new Error("wrong fixture token");
    throw new Error("synthetic GraphQL boundary");
  };`;
  const result = spawnSync(process.execPath, [
    "--import", "data:text/javascript," + encodeURIComponent(fixture),
    fileURLToPath(new URL("../dist/index.js", import.meta.url)),
  ], {
    env: {
      "INPUT_GITHUB-TOKEN": "synthetic",
      "INPUT_OUTPUT-DIR": "",
      INPUT_USERNAME: "fixture",
      INPUT_THEME: "",
      INPUT_CARDS: "",
    },
    encoding: "utf8",
    timeout: 20_000,
  });
  expect(result.error).toBeUndefined();
  expect(result.status).toBe(1);
  expect(result.stdout).toContain("generating 13 cards for @fixture");
  expect(result.stderr).toContain("synthetic GraphQL boundary");
  expect(result.stderr).not.toContain("Missing required input");
}, 30_000);
