import metadata from "../seo-routes.json";
import { site, structuredData } from "../search-schema.mjs";

export function applyRouteMetadata(pathname: string, document: Document): void {
  const route = (pathname.replace(/\/$/, "") || "/") as keyof typeof metadata;
  if (!Object.hasOwn(metadata, route)) return;
  const value = metadata[route];
  const canonical = site + route;
  document.title = value.title;
  for (const [selector, content] of [
    ['meta[name="description"]', value.description],
    ['meta[property="og:title"]', value.title],
    ['meta[property="og:description"]', value.description],
    ['meta[property="og:url"]', canonical],
    ['meta[name="twitter:title"]', value.title],
    ['meta[name="twitter:description"]', value.description],
  ] as const) {
    const tag = document.querySelector<HTMLMetaElement>(selector);
    if (tag) tag.content = content;
  }
  const link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (link) link.href = canonical;
  const schema = document.querySelector<HTMLScriptElement>('script[type="application/ld+json"]');
  if (schema)
    schema.textContent = JSON.stringify(structuredData(route, value.title, value.description));
}
