import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = path.join(root, "dist");
const site = "https://sigil-cvt.pages.dev";
const routes = JSON.parse(await fs.readFile(path.join(root, "src/seo-routes.json"), "utf8"));
const home = await fs.readFile(path.join(dist, "index.html"), "utf8");
const escape = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function meta(html, attribute, key, value) {
  const pattern = new RegExp(`<meta\\s+${attribute}="${key}"\\s+content="[^"]*"\\s*/?>`);
  assert.match(html, pattern, `Missing ${key} tag in built HTML`);
  return html.replace(pattern, `<meta ${attribute}="${key}" content="${escape(value)}" />`);
}

for (const [route, { title, description }] of Object.entries(routes)) {
  const url = site + route;
  let html = home
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escape(title)}</title>`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${url}" />`);
  for (const [attribute, key, value] of [
    ["name", "description", description],
    ["property", "og:title", title],
    ["property", "og:description", description],
    ["property", "og:url", url],
    ["name", "twitter:title", title],
    ["name", "twitter:description", description],
  ]) {
    html = meta(html, attribute, key, value);
  }
  assert(html.includes(`href="${url}"`), `Missing canonical for ${route}`);
  assert(
    html.includes(
      'name="google-site-verification" content="30SPYX33KBFz1CXcRVEOkPZF4xBklB8NU90uIYIrVEM"',
    ),
  );
  // A real file for each extensionless route, rather than a single home SEO shell.
  await fs.writeFile(
    path.join(dist, route === "/" ? "index.html" : route.slice(1) + ".html"),
    html,
  );
}
await fs.writeFile(
  path.join(dist, "sitemap.xml"),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    Object.keys(routes)
      .map((route) => `  <url><loc>${site}${route}</loc></url>`)
      .join("\n") +
    "\n</urlset>\n",
);
await fs.writeFile(
  path.join(dist, "robots.txt"),
  `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`,
);
await fs.writeFile(
  path.join(dist, "404.html"),
  '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page not found — Sigil</title></head><body><main><h1>Page not found</h1><p><a href="/">Return to Sigil</a> or <a href="/docs">view documentation</a>.</p></main></body></html>\n',
);
console.log(
  `SEO: generated ${Object.keys(routes).length} indexable pages, sitemap, robots and 404.`,
);
