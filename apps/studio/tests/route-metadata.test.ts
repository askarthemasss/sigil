import { expect, it } from "vitest";
import { applyRouteMetadata } from "../src/lib/route-metadata.js";
import metadata from "../src/seo-routes.json";
import { site, structuredData } from "../src/search-schema.mjs";

it("refreshes SEO tags on every navigation, including trailing slashes", () => {
  const tags = new Map<string, { content?: string; href?: string; textContent?: string }>();
  const doc = {
    title: "",
    querySelector(selector: string) {
      if (!tags.has(selector)) tags.set(selector, {});
      return tags.get(selector);
    },
  };
  for (const [path, { title, description }] of Object.entries(metadata)) {
    applyRouteMetadata(path === "/" ? path : path + "/", doc as unknown as Document);
    expect(doc.title).toBe(title);
    expect(tags.get('meta[name="description"]')?.content).toBe(description);
    expect(tags.get('meta[property="og:title"]')?.content).toBe(title);
    expect(tags.get('meta[property="og:description"]')?.content).toBe(description);
    expect(tags.get('meta[property="og:url"]')?.content).toBe(site + path);
    expect(tags.get('meta[name="twitter:title"]')?.content).toBe(title);
    expect(tags.get('meta[name="twitter:description"]')?.content).toBe(description);
    expect(tags.get('link[rel="canonical"]')?.href).toBe(site + path);
    expect(tags.get('script[type="application/ld+json"]')?.textContent).toBe(
      JSON.stringify(structuredData(path, title, description)),
    );
  }
});
