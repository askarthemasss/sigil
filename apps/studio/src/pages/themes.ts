import { Component, inject } from "@angular/core";
import { VqSearch, VqButton } from "velqora-ui";
import { ActivatedRoute, Router } from "@angular/router";
import { BUILTIN_THEMES, contrastRatio } from "@sigil/core";
import { pack } from "../store/studio-store.js";
@Component({
  imports: [VqSearch, VqButton],
  template: ` <div class="page">
    <div class="row border-b border-line pb-6">
      <div>
        <p class="notebook-kicker">Gallery</p>
        <h1>Theme Gallery</h1>
        <p class="notebook-lede">
          Six built-in palettes with measured contrast ratios and five-step heat ramps.
        </p>
      </div>
      <a
        class="notebook-btn notebook-btn--primary"
        href="https://github.com/askarthemasss/sigil/issues/new?template=theme_submission.yml"
        target="_blank"
        rel="noreferrer"
        >Submit a Theme</a
      >
    </div>
    <div class="row my-6">
      <vq-search
        class="w-full max-w-sm"
        label="Search themes"
        placeholder="Search by theme or author…"
        [value]="query"
        (valueChange)="update($event, mode)"
      />
      <div class="segmented">
        @for (m of modes; track m) {
          <button
            class="segmented__btn capitalize"
            [attr.data-active]="mode === m"
            [attr.aria-pressed]="mode === m"
            (click)="update(query, m)"
          >
            {{ m }}
          </button>
        }
      </div>
    </div>
    <p role="status">
      {{ filtered.length }} {{ filtered.length === 1 ? "theme" : "themes" }}
      @if (mode !== "all") {
        in {{ mode }} mode
      }
    </p>
    <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 mt-4">
      @for (t of filtered; track t.id) {
        <article class="notebook-card p-5 space-y-4">
          <div
            class="rounded-lg p-5"
            [style.background]="t.colors.bg"
            [style.color]="t.colors.text"
          >
            <div class="row font-mono">
              {{ t.name }} <span [style.color]="t.colors.accent">{{ t.mode }}</span>
            </div>
            <div class="flex gap-1 mt-5">
              @for (c of t.heat; track $index) {
                <span class="h-8 flex-1 rounded" [style.background]="c"></span>
              }
            </div>
          </div>
          <div class="row">
            <h2>{{ t.name }}</h2>
            <span class="text-sm">by &#64;{{ t.author }}</span>
          </div>
          <dl class="text-sm">
            <div class="row">
              <dt>Text contrast</dt>
              <dd>{{ ratio(t.colors.text, t.colors.bg).toFixed(1) }}:1</dd>
            </div>
            <div class="row">
              <dt>Accent contrast</dt>
              <dd>{{ ratio(t.colors.accent, t.colors.bg).toFixed(1) }}:1</dd>
            </div>
          </dl>
          <vq-button
            shape="pill"
            variant="outline"
            [block]="true"
            (pressed)="apply(t.id)"
            [ariaLabel]="'Use the ' + t.name + ' theme'"
          >
            Use in Studio
          </vq-button>
        </article>
      } @empty {
        <div>
          <h2>No themes match</h2>
          <p>Try another search, or clear the mode filter.</p>
          <vq-button shape="pill" variant="outline" (pressed)="update('', 'all')"
            >Clear filters</vq-button
          >
        </div>
      }
    </div>
  </div>`,
})
export class ThemesPage {
  router = inject(Router);
  route = inject(ActivatedRoute);
  modes = ["all", "light", "dark"];
  ratio = contrastRatio;
  get query() {
    return this.route.snapshot.queryParamMap.get("q") ?? "";
  }
  get mode() {
    const mode = this.route.snapshot.queryParamMap.get("mode");
    return mode && this.modes.includes(mode) ? mode : "all";
  }
  get filtered() {
    return Object.values(BUILTIN_THEMES).filter(
      (t) =>
        (this.mode === "all" || t.mode === this.mode) &&
        [t.name, t.author].some((s) => s.toLowerCase().includes(this.query.toLowerCase())),
    );
  }
  update(q: string, mode: string) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: q || null, mode: mode === "all" ? null : mode },
      queryParamsHandling: "merge",
      replaceUrl: true,
    });
  }
  apply(id: string) {
    pack().setTheme(id);
    void this.router.navigateByUrl("/studio");
  }
}
