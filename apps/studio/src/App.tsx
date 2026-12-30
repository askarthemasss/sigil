import { useEffect } from "react";
import { applyRouteMetadata } from "./lib/route-metadata.js";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { LandingPage } from "./pages/landing.js";
import { StudioPage } from "./pages/studio.js";
import { ThemesPage } from "./pages/themes.js";
import { ExplorerPage } from "./pages/explorer.js";
import { DocsPage } from "./pages/docs.js";

export function App() {
  const { pathname } = useLocation();
  useEffect(() => applyRouteMetadata(pathname, document), [pathname]);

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
