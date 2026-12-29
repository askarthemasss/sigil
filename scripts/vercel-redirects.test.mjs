import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));

test("Vercel hosts serve the studio independently of Cloudflare", () => {
  assert.equal(config.redirects, undefined, "Do not redirect the fallback host to Cloudflare");
  assert.equal(config.routes, undefined, "Do not add a cross-host routing layer");
});

test("studio deployment and SPA rewrite retain the existing API exclusions", () => {
  assert.equal(config.framework, "vite");
  assert.equal(config.installCommand, "pnpm install --frozen-lockfile");
  assert.equal(config.buildCommand, "pnpm --filter @sigil/studio build");
  assert.equal(config.outputDirectory, "apps/studio/dist");
  assert.deepEqual(config.rewrites.at(-1), {
    source: "/((?!c/|v1/|snapshot/|health$).*)",
    destination: "/index.html",
  });
});

test("generated SEO routes take precedence over the SPA fallback", () => {
  const pages = JSON.parse(readFileSync(new URL("../apps/studio/src/seo-routes.json", import.meta.url), "utf8"));
  assert.deepEqual(
    config.rewrites.slice(0, -1),
    Object.keys(pages).filter((route) => route !== "/").map((route) => ({
      source: route, destination: route + ".html",
    })),
  );
});
