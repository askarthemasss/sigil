// Keep static and client-side route descriptions identical.
export const site = "https://sigil-cvt.pages.dev";
export function structuredData(route, title, description) {
  const application = ["/", "/studio", "/explorer"].includes(route);
  const page = {
    "@context": "https://schema.org",
    "@type": application ? "WebApplication" : route === "/themes" ? "CollectionPage" : "WebPage",
    name: route === "/" ? "Sigil" : title,
    url: site + route,
    description,
    ...(route !== "/" ? { isPartOf: { "@type": "WebSite", name: "Sigil", url: site + "/" } } : {}),
    ...(application
      ? {
          applicationCategory: "DeveloperApplication",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        }
      : {}),
  };
  if (route !== "/") return page;
  const { "@context": context, ...app } = page;
  return {
    "@context": context,
    "@graph": [{ "@type": "WebSite", name: "Sigil", url: site + "/" }, app],
  };
}
