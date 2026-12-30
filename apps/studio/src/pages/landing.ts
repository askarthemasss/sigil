import { RouterLink } from "@angular/router";
import { Preview } from "../components/shared.js";
import { BUILTIN_THEMES, CARD_IDS } from "@sigil/core";
import { getDemoSnapshot } from "../services/snapshot-service.js";
import { Component } from "@angular/core";
@Component({
  imports: [RouterLink, Preview],
  template: `
    <section class="relative overflow-hidden border-b border-line bg-cream py-16 sm:py-20 lg:py-28">
      <div
        class="margin-thread left-[clamp(16px,5vw,80px)] hidden lg:block"
        aria-hidden="true"
      ></div>

      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div class="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div class="flex flex-col gap-6 lg:col-span-7">
            <div
              class="hero-anim hero-anim--1 inline-flex w-fit items-center gap-2.5 rounded-full border border-line bg-[var(--card-bg)] px-3.5 py-2"
            >
              <span class="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true"></span>
              <span class="notebook-kicker">SVG flair for GitHub profiles</span>
            </div>

            <h1
              class="hero-anim hero-anim--2 text-balance font-display text-5xl font-light leading-[1.05] tracking-[0.03em] text-charcoal sm:text-6xl lg:text-7xl"
            >
              GitHub flair, <em class="italic text-terracotta-ink">drawn in ink</em>.
            </h1>

            <p class="hero-anim hero-anim--3 notebook-lede max-w-xl">
              Thirty-one cards for your profile — activity skylines, streak trackers, language
              ledgers, and achievement matrices. Rendered as SVG, with no screenshots or
              rasterization.
            </p>

            <div class="hero-anim hero-anim--4 flex flex-wrap items-center gap-3">
              <a routerLink="/studio" class="notebook-btn notebook-btn--primary">
                <span>Open the Studio</span>
              </a>
              <a routerLink="/themes" class="notebook-btn notebook-btn--secondary">
                <span>Browse Themes</span>
              </a>
            </div>

            <dl
              class="hero-anim hero-anim--5 mt-4 grid max-w-xl grid-cols-3 gap-4 border-t border-line pt-6"
            >
              @for (stat of stats; track $index) {
                <div class="flex flex-col-reverse">
                  <dt class="mt-1 font-sans text-xs uppercase tracking-[0.1em] text-warm-grey">
                    {{ stat.label }}
                  </dt>
                  <dd class="font-display text-3xl font-light tracking-[0.04em] text-charcoal">
                    {{ stat.value }}
                  </dd>
                </div>
              }
            </dl>
          </div>

          <div class="relative lg:col-span-5">
            <div class="hero-orbit hidden lg:block" aria-hidden="true"></div>
            <div class="notebook-card hero-anim hero-anim--3 relative p-3 sm:p-4">
              <div class="flex items-center justify-between gap-3 border-b border-line px-2 pb-3">
                <span class="notebook-kicker">Sample notebook</span>
                <span class="truncate font-mono text-xs text-warm-grey">
                  &#64;torvalds · Obsidian
                </span>
              </div>

              <div class="mt-3 flex flex-col gap-3">
                <div class="overflow-hidden rounded-md border border-line bg-[var(--card-item-bg)]">
                  <sigil-preview
                    [card]="overview"
                    [snapshot]="demoSnapshot"
                    [theme]="obsidianTheme"
                  />
                </div>
                <div class="overflow-hidden rounded-md border border-line bg-[var(--card-item-bg)]">
                  <sigil-preview
                    [card]="streak"
                    [snapshot]="demoSnapshot"
                    [theme]="obsidianTheme"
                  />
                </div>
              </div>

              <p class="mt-3 px-2 font-display text-sm italic text-warm-grey">
                Two cards from the sample pack. Load your own handle in the studio.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="border-b border-line bg-sage py-20 sm:py-24">
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <p class="notebook-kicker">Field notes</p>
        <h2>A quiet frame for the work</h2>
        <p class="notebook-lede">
          The cards are the content. The interface is paper, ink, and a single gold rule.
        </p>

        <div class="mt-12 grid grid-cols-1 items-start gap-5 md:grid-cols-3">
          @for (feature of features; track $index) {
            <article class="notebook-card p-6">
              <div class="flex items-start justify-between gap-4">
                <span class="font-display text-sm italic text-terracotta-ink">
                  {{ feature.number }}
                </span>
              </div>
              <h3 class="mt-5 font-display text-xl font-normal tracking-[0.03em] text-charcoal">
                {{ feature.title }}
              </h3>
              <p class="notebook-body mt-2">{{ feature.description }}</p>
            </article>
          }
        </div>
      </div>
    </section>

    <section class="relative overflow-hidden bg-parchment py-20 sm:py-24">
      <div
        class="margin-thread right-[clamp(16px,5vw,80px)] hidden lg:block"
        aria-hidden="true"
      ></div>
      <div class="mx-auto max-w-3xl px-4 text-center sm:px-6">
        <div class="notebook-rule mx-auto mb-6" aria-hidden="true"></div>
        <p class="notebook-kicker">A blank page</p>
        <h2>Ready to design your flair pack?</h2>
        <p class="notebook-lede">
          No signup. Open the studio, arrange your cards, and copy a snippet.
        </p>

        <div class="mt-8 flex flex-wrap justify-center gap-3">
          <a routerLink="/studio" class="notebook-btn notebook-btn--primary">
            <span>Launch the Studio</span>
          </a>
          <a routerLink="/docs" class="notebook-btn notebook-btn--secondary">
            <span>Read the Docs</span>
          </a>
        </div>

        <div class="mt-8 flex flex-wrap justify-center gap-2">
          @for (chip of trustChips; track $index) {
            <span class="notebook-chip">
              {{ chip }}
            </span>
          }
        </div>
      </div>
    </section>
  `,
})
export class LandingPage {
  features = [
    {
      number: "01",
      title: "SVG, not screenshots",
      description:
        "Every card is drawn as vector output. No headless browser, no canvas, no image pipeline.",
    },
    {
      number: "02",
      title: "Themes with a point of view",
      description:
        "Six built-in palettes, five-step heat ramps, and accent or background overrides. Your flair should sound like you.",
    },
    {
      number: "03",
      title: "Runs in your workflow",
      description:
        "The GitHub Action writes static SVG copies inside your repository, so your profile keeps working without a hosted API.",
    },
  ];

  trustChips = ["SVG output", "Open source", "No signup", "No tracking"];

  stats = [
    { value: String(CARD_IDS.length), label: "Card types" },
    { value: "6", label: "Built-in themes" },
    { value: "0", label: "Accounts needed" },
  ];

  demoSnapshot = getDemoSnapshot("torvalds");
  obsidianTheme = BUILTIN_THEMES.obsidian!;
  overview = { uid: "hero-overview", card: "overview", params: { show_rank: "1" } } as const;
  streak = { uid: "hero-streak", card: "streak", params: {} } as const;
}
