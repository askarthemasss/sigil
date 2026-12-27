import { expect, it } from "vitest";
import { createSnippetDownload } from "../src/lib/snippet-download.js";

it("downloads the exact selected snippet with its matching extension", () => {
  expect(
    createSnippetDownload(
      "octocat",
      1,
      "markdown",
      "[![card](https://example.com/a)](https://github.com/octocat)",
    ),
  ).toEqual({
    filename: "sigil-octocat.md",
    content: "[![card](https://example.com/a)](https://github.com/octocat)",
  });
  expect(createSnippetDownload("octocat", 1, "html", "<img src='example'>")?.filename).toBe(
    "sigil-octocat.html",
  );
  expect(createSnippetDownload("octocat", 1, "url", "https://example.com/a")?.filename).toBe(
    "sigil-octocat.txt",
  );
});

it("does not download an invalid username or empty pack", () => {
  expect(createSnippetDownload("../private", 1, "url", "something")).toBeNull();
  expect(createSnippetDownload("octocat", 0, "url", "something")).toBeNull();
  expect(createSnippetDownload("octocat", 1, "url", "")).toBeNull();
});
