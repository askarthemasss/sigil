import { APP_BASE_HREF } from "@angular/common";
import { VqButton } from "velqora-ui";
import { Component, inject, ErrorHandler, signal } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
  provideRouter,
  withInMemoryScrolling,
} from "@angular/router";
import { applyRouteMetadata } from "./lib/route-metadata.js";
import { uiTheme, toggleTheme } from "./store/ui-theme-store.js";
import { LandingPage } from "./pages/landing.js";
import "./styles/globals.css";

const failed = signal(false);
@Component({
  selector: "sigil-root",
  imports: [RouterLink, RouterOutlet, RouterLinkActive, VqButton],
  template: ` <div class="flex min-h-screen flex-col bg-cream text-charcoal">
    <a
      href="#main"
      class="sr-only focus:not-sr-only focus:absolute focus:z-[10000] focus:bg-cream focus:p-4"
      >Skip to content</a
    >
    <div class="grain-overlay" aria-hidden="true"></div>
    <header class="sticky top-0 z-40 border-b border-line bg-[var(--header-bg)] backdrop-blur-sm">
      <div
        class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 px-4 sm:px-6 lg:px-8"
      >
        <a
          routerLink="/"
          aria-label="Sigil home"
          class="flex min-h-16 items-center gap-2 font-display text-3xl"
          ><img src="/logo.svg" alt="" width="34" height="34" />Sigil</a
        >
        <nav
          aria-label="Primary"
          class="order-last flex w-full justify-between md:order-none md:w-auto md:gap-6"
        >
          @for (link of links; track link.path) {
            <a
              class="inline-flex min-h-11 items-center text-xs font-medium sm:uppercase sm:tracking-wider"
              [routerLink]="link.path"
              routerLinkActive="active-link"
              ariaCurrentWhenActive="page"
              >{{ link.name }}</a
            >
          }
        </nav>
        <div class="flex items-center gap-2">
          <button
            class="theme-toggle"
            (click)="toggle()"
            [attr.aria-label]="'Switch to ' + (theme() === 'dark' ? 'light' : 'dark') + ' theme'"
          >
            <span class="theme-toggle__disc" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                class="theme-toggle__icon theme-toggle__icon--light"
              >
                <circle cx="12" cy="12" r="5" />
                <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2" />
              </svg>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                class="theme-toggle__icon theme-toggle__icon--dark"
              >
                <path d="M9 2a10 10 0 1 0 13 13A10 10 0 0 1 9 2Z" />
              </svg> </span
            ><span class="theme-toggle__text">{{
              theme() === "dark" ? "day mode" : "night mode"
            }}</span>
          </button>
          <a
            class="notebook-btn notebook-btn--secondary"
            href="https://github.com/askarthemasss/sigil"
            target="_blank"
            rel="noreferrer"
            >GitHub</a
          >
        </div>
      </div>
    </header>
    <main id="main" tabindex="-1" class="flex-1 w-full">
      @if (failed()) {
        <div role="alert" class="page">
          Something went wrong.
          <vq-button shape="pill" variant="outline" (pressed)="reload()">Reload Sigil</vq-button>
        </div>
      } @else {
        <router-outlet />
      }
    </main>
    <footer class="border-t border-line bg-sage">
      <div class="page flex flex-wrap items-center justify-between gap-4">
        <span>© {{ year }} Sigil · Open source</span>
        <nav aria-label="Footer" class="flex flex-wrap gap-x-4 text-sm">
          @for (link of links; track link.path) {
            <a class="inline-flex items-center min-h-11" [routerLink]="link.path">{{
              link.name
            }}</a>
          }
          <a class="inline-flex items-center min-h-11" href="https://github.com/askarthemasss/sigil"
            >Source</a
          >
        </nav>
      </div>
    </footer>
  </div>`,
})
class App {
  links = [
    { name: "Studio", path: "/studio" },
    { name: "Themes", path: "/themes" },
    { name: "API Explorer", path: "/explorer" },
    { name: "Docs", path: "/docs" },
  ];
  theme = uiTheme;
  toggle = toggleTheme;
  failed = failed;
  year = new Date().getFullYear();
  reload() {
    location.reload();
  }
  constructor() {
    inject(Router).events.subscribe((event) => {
      if (event instanceof NavigationEnd)
        applyRouteMetadata(event.urlAfterRedirects.split(/[?#]/)[0]!, document);
    });
  }
}
bootstrapApplication(App, {
  providers: [
    { provide: APP_BASE_HREF, useValue: "/" },
    {
      provide: ErrorHandler,
      useValue: {
        handleError(error: unknown) {
          console.error(error);
          failed.set(true);
        },
      },
    },
    provideRouter(
      [
        { path: "", component: LandingPage },
        {
          path: "studio",
          loadComponent: () => import("./pages/studio.js").then((m) => m.StudioPage),
        },
        {
          path: "themes",
          loadComponent: () => import("./pages/themes.js").then((m) => m.ThemesPage),
        },
        {
          path: "explorer",
          loadComponent: () => import("./pages/explorer.js").then((m) => m.ExplorerPage),
        },
        { path: "docs", loadComponent: () => import("./pages/docs.js").then((m) => m.DocsPage) },
        { path: "**", redirectTo: "" },
      ],
      withInMemoryScrolling({ scrollPositionRestoration: "enabled", anchorScrolling: "enabled" }),
    ),
  ],
});
