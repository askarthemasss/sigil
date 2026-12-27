import { useEffect } from "react";
import metadata from "./seo-routes.json";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { LandingPage } from "./pages/landing.js";
import { StudioPage } from "./pages/studio.js";
import { ThemesPage } from "./pages/themes.js";
import { ExplorerPage } from "./pages/explorer.js";
import { DocsPage } from "./pages/docs.js";

export function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    const route = (pathname.replace(/\/$/, "") || "/") as keyof typeof metadata;
    const value = metadata[route];
    if (!value) return;
    const canonical = `https://sigil-cvt.pages.dev${route}`;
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
  }, [pathname]);

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/studio" element={<StudioPage />} />
      <Route path="/themes" element={<ThemesPage />} />
      <Route path="/explorer" element={<ExplorerPage />} />
      <Route path="/docs" element={<DocsPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
