import { expect, it } from "vitest";
import { exportPack } from "../src/lib/pack-export.js";

const origin = "https://render.example";
const pack = {
  user: "fixture",
  theme: "obsidian",
  overrides: { text: "#abcdef" },
  cards: [
    { uid: "a", card: "repo", params: { repo: "a&b", empty: "" } },
    { uid: "b", card: "repo", params: { repo: "second", empty: "" } },
  ],
  exportFormat: "url",
} as const;
const input = { ...pack, cards: [...pack.cards] };

it("keeps duplicate cards in order, encodes params and strips the override hash", () => {
  const urls = ["a%26b", "second"].map(
    (repo) => origin + "/c/repo/fixture?theme=obsidian&repo=" + repo + "&text=abcdef",
  );
  expect(exportPack(input, origin)).toBe(urls.join("\n"));
  expect(exportPack({ ...input, exportFormat: "markdown" }, origin)).toBe(
    urls.map((url) => "[![fixture's repo](" + url + ")](https://github.com/fixture)").join("\n\n"),
  );
  expect(exportPack({ ...input, exportFormat: "html" }, origin)).toBe(
    urls
      .map(
        (url) =>
          `<a href="https://github.com/fixture"><img src="${url.replaceAll("&", "&amp;")}" alt="fixture's repo" /></a>`,
      )
      .join("\n"),
  );
});

it("keeps invalid handles and empty packs out of embed links", () => {
  expect(exportPack({ ...input, user: "../" }, origin)).toBe("<!-- Invalid GitHub username -->");
  expect(exportPack({ ...input, cards: [] }, origin)).toBe("<!-- No cards configured -->");
});
