import {
  Component,
  Injector,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  signal,
} from "@angular/core";
import { VqSelect, VqInput, VqNumber, VqButton, VqDialog, VqColor } from "velqora-ui";
import {
  BUILTIN_THEMES,
  CARD_IDS,
  CARD_PARAM_SCHEMAS,
  GITHUB_LOGIN_RE,
  HEX_RE,
  resolveTheme,
  type CardId,
  type GithubSnapshot,
} from "@sigil/core";
import { pack } from "../store/studio-store.js";
import { Preview, CodeBlock, download } from "../components/shared.js";
import { fetchSnapshot, getDemoSnapshot } from "../services/snapshot-service.js";
import { SnapshotError } from "../services/github-rest.js";
import { exportPack } from "../lib/pack-export.js";
import { renderOrigin } from "../lib/render-url.js";
import { ENV } from "../lib/env.js";
import { createSnippetDownload } from "../lib/snippet-download.js";
import type { PackCard } from "../types.js";

const snapshots = signal(new Map<string, GithubSnapshot>());
const names: Record<string, string> = {
  text: "Text color (6 hex digits, no #)",
  show_rank: "Show rank badge",
  hide_longest_streak: "Hide longest streak",
  langs_count: "Max languages",
  weeks: "Weeks to show",
  show_dots: "Show point dots",
  show_unearned: "Show unearned badges",
  repo: "Specific repo name",
  tagline: "Custom tagline",
};
export function fieldsFor(card: CardId) {
  const schema = CARD_PARAM_SCHEMAS[card];
  const defaults: Record<string, unknown> = schema.parse({ user: "fixture" });
  return Object.keys(schema.shape)
    .filter((key) => !["user", "theme", "bg", "accent"].includes(key))
    .map((key) => {
      const value = defaults[key];
      const options =
        value === "0" || value === "1"
          ? [
              { id: "1", label: "Enabled" },
              { id: "0", label: "Disabled" },
            ]
          : key === "layout"
            ? ["bar", "donut", "compact"].map((id) => ({ id, label: id }))
            : [];
      return {
        key,
        label: names[key] ?? key.replaceAll("_", " "),
        options,
        fallback: String(value ?? ""),
        numeric: typeof value === "number" || ["radius", "year"].includes(key),
        arbitraryFraction: ["size_weight", "count_weight", "utc_offset"].includes(key),
      };
    });
}

@Component({
  imports: [VqSelect, VqInput, VqNumber, VqButton, VqDialog, VqColor, Preview, CodeBlock],
  template: ` @let s = state();
    <div class="page">
      <div class="row border-b border-line pb-6 mb-6">
        <div>
          <p class="notebook-kicker">Workbench</p>
          <h1>Flair Pack Studio</h1>
          <p class="notebook-lede">Configure the pack, set a theme, and copy an embed snippet.</p>
        </div>
        <span role="status" class="notebook-chip"
          >{{
            loading()
              ? "Fetching"
              : live()
                ? error()
                  ? "Last loaded data for"
                  : "Live data for"
                : "Sample data for"
          }}
          &#64;{{ s.user }}</span
        >
      </div>
      @if (error()) {
        <p role="alert" class="mb-5 notebook-card p-4">
          {{ error() }}
          {{ live() ? "Showing the last loaded data." : "Showing sample data meanwhile." }}
        </p>
      }
      <div class="studio-workbench grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div class="studio-controls notebook-card divide-y divide-line min-w-0 lg:col-span-4">
          @if (selected(); as card) {
            <aside class="studio-mobile-preview" aria-label="Live preview of selected card">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-medium">Live preview · {{ cardLabel(card.card) }}</span>
                <a
                  class="text-xs text-terracotta-ink underline"
                  href="#pack-preview"
                  (click)="jumpToPreview($event)"
                  >Full pack ↓</a
                >
              </div>
              <sigil-preview [card]="card" [snapshot]="snapshot()" [theme]="theme()" />
            </aside>
          }
          <section class="p-4 space-y-3" aria-label="Pack cards">
            <div class="row">
              <h2>Pack cards</h2>
              <span class="notebook-chip" aria-live="polite">{{ s.cards.length }} cards</span>
            </div>
            <a
              class="notebook-btn notebook-btn--secondary w-full lg:hidden"
              href="#pack-preview"
              (click)="jumpToPreview($event)"
              >View pack preview ↓</a
            >
            <div class="rounded-lg border border-line-strong bg-parchment p-3 space-y-3">
              <vq-select
                #chooser
                id="add-card"
                label="Add a card"
                placeholder="Choose from 31 cards…"
                [options]="cardOptions()"
                [searchable]="true"
                searchPlaceholder="Search cards"
                [value]="''"
                (valueChange)="addCard($event, chooser)"
              />
            </div>
            <p class="text-sm text-warm-grey">
              Choose a card to add it instantly. Added cards are unavailable; select a card below to
              edit its options.
            </p>
            @for (c of s.cards; track c.uid) {
              <div
                class="pack-row rounded-lg border border-line"
                [class.bg-blush]="s.selectedUid === c.uid"
              >
                <button
                  class="min-w-0 break-words text-left px-2 text-sm"
                  [attr.aria-pressed]="s.selectedUid === c.uid"
                  [attr.aria-label]="'Edit ' + c.card + ' card'"
                  (click)="editCard(c.uid)"
                >
                  <span class="block">{{ cardLabel(c.card) }}</span>
                  @if (s.selectedUid === c.uid) {
                    <span aria-hidden="true" class="block text-xs text-terracotta-ink"
                      >Editing</span
                    >
                  }
                </button>
                <vq-button
                  variant="quiet"
                  shape="square"
                  [block]="true"
                  [iconOnly]="true"
                  icon="↑"
                  [ariaLabel]="'Move ' + c.card + ' up'"
                  [disabled]="$first"
                  (pressed)="move(c.uid, -1)"
                />
                <vq-button
                  variant="quiet"
                  shape="square"
                  [block]="true"
                  [iconOnly]="true"
                  icon="↓"
                  [ariaLabel]="'Move ' + c.card + ' down'"
                  [disabled]="$last"
                  (pressed)="move(c.uid, 1)"
                />
                <vq-button
                  variant="quiet"
                  shape="square"
                  [block]="true"
                  [iconOnly]="true"
                  icon="×"
                  [ariaLabel]="'Remove ' + c.card"
                  (pressed)="remove(c.uid)"
                />
              </div>
            } @empty {
              <p>Add a card to start your pack.</p>
            }
            @if (removed; as item) {
              <div role="status" class="row">
                {{ cardLabel(item.card.card) }} removed
                @if (isAdded(item.card.card)) {
                  <span class="text-xs">This card is already in your pack.</span>
                }
                <vq-button
                  shape="pill"
                  variant="outline"
                  [disabled]="isAdded(item.card.card)"
                  (pressed)="undoRemoval()"
                >
                  Undo
                </vq-button>
              </div>
            }
          </section>
          <section id="card-options" class="p-4 space-y-4" aria-label="Card options">
            @if (selected(); as c) {
              <div>
                <h2>{{ cardLabel(c.card) }} options</h2>
                <p class="text-sm text-warm-grey">Customize the selected card.</p>
              </div>
              @for (field of fields(); track field.key) {
                @if (field.options.length) {
                  <vq-select
                    [label]="field.label"
                    [options]="field.options"
                    [value]="c.params[field.key] ?? field.fallback"
                    (valueChange)="change(c, field.key, $event)"
                  />
                } @else if (field.numeric || field.arbitraryFraction) {
                  <vq-number
                    [id]="'param-' + field.key"
                    [label]="field.label"
                    [value]="numericValue(c, field.key, field.fallback)"
                    [step]="field.arbitraryFraction ? 'any' : 1"
                    (valueChange)="change(c, field.key, $event === null ? '' : $event.toString())"
                  />
                } @else {
                  <vq-input
                    [id]="'param-' + field.key"
                    [label]="field.label"
                    [value]="c.params[field.key] ?? field.fallback"
                    (valueChange)="change(c, field.key, $event)"
                  />
                }
              }
            } @else {
              <h2>Card options</h2>
              <p class="text-sm">Choose a card from your pack to customize it.</p>
            }
          </section>
          <section class="space-y-4 p-4">
            <div class="row">
              <h2>Pack settings</h2>
              <vq-dialog
                trigger="Reset"
                title="Reset the pack to defaults?"
                closeLabel="Cancel"
                confirmLabel="Reset pack"
                [showClose]="false"
                (confirmed)="restoreDefaults()"
              >
                This clears your cards, theme, and color overrides.
              </vq-dialog>
            </div>
            <form
              class="sigil-form-row"
              autocapitalize="none"
              spellcheck="false"
              (submit)="$event.preventDefault(); load()"
            >
              <vq-input
                id="github-username"
                label="GitHub username"
                [value]="draft"
                (valueChange)="draft = $event"
                autocomplete="off"
                [limit]="39"
                [invalid]="!!draft.trim() && !valid"
                errorText="Enter a valid GitHub username (letters, numbers, single hyphens)."
                hint="Press Load to fetch. Typing uses no GitHub requests."
              />
              <vq-button
                class="form-action"
                type="submit"
                shape="pill"
                [block]="true"
                [disabled]="!valid"
              >
                Load
              </vq-button>
            </form>
            <fieldset>
              <legend class="notebook-label">Card theme</legend>
              <div class="flex flex-wrap gap-2">
                @for (t of themes; track t.id) {
                  <button
                    class="notebook-btn notebook-btn--secondary"
                    [class.bg-blush]="s.theme === t.id"
                    [attr.aria-pressed]="s.theme === t.id"
                    (click)="s.setTheme(t.id)"
                  >
                    <span class="size-3 rounded-full" [style.background]="t.colors.accent"></span
                    >{{ t.name }}
                  </button>
                }
              </div>
            </fieldset>
            <fieldset>
              <legend class="notebook-label">Card colors</legend>
              <div class="grid grid-cols-2 gap-3">
                @for (key of colors; track key) {
                  <div class="min-w-0 space-y-1">
                    <vq-color
                      [id]="'override-' + key"
                      [label]="key === 'bg' ? 'Background' : 'Accent'"
                      [value]="theme().colors[key]"
                      (valueChange)="colorChange(key, $event)"
                    />
                    <span class="block font-mono text-xs text-warm-grey">{{
                      theme().colors[key]
                    }}</span>
                    <vq-button
                      variant="quiet"
                      shape="pill"
                      [block]="true"
                      [ariaLabel]="key === 'bg' ? 'Reset background color' : 'Reset accent color'"
                      [disabled]="!overrides()[key]"
                      (pressed)="clearColor(key)"
                      >Theme default</vq-button
                    >
                  </div>
                }
              </div>
            </fieldset>
          </section>
          <section class="p-4 space-y-3">
            <h2>Export</h2>
            <div class="segmented w-full" role="group" aria-label="Export format">
              @for (f of formats; track f.id) {
                <button
                  class="segmented__btn"
                  [attr.data-active]="s.exportFormat === f.id"
                  [attr.aria-pressed]="s.exportFormat === f.id"
                  (click)="s.setExportFormat(f.id)"
                >
                  {{ f.label }}
                </button>
              }
            </div>
            <sigil-code [code]="snippet()" label="Embed snippet" />
            <vq-button
              shape="pill"
              variant="outline"
              [block]="true"
              [disabled]="!file()"
              (pressed)="save()"
              >Download snippet</vq-button
            >
            @if (!configured) {
              <p class="text-sm">
                These URLs use a placeholder host. Set
                <code class="break-all">VITE_RENDER_API_URL</code> before copying.
              </p>
            }
          </section>
        </div>
        <section
          id="pack-preview"
          tabindex="-1"
          class="pack-preview-panel notebook-card min-w-0 p-4 sm:p-6 lg:col-span-8"
          aria-label="Pack preview"
        >
          <div class="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
            <div class="min-w-0">
              <p class="notebook-kicker">Your composition</p>
              <h2>Pack preview ({{ s.cards.length }} cards)</h2>
              <p class="text-sm text-warm-grey">
                Select a preview card to edit it. Export follows the pack order.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2 min-w-0">
              @if (!live()) {
                <span class="notebook-chip">Sample</span>
              }
              <span class="text-xs break-all">&#64;{{ s.user }} · {{ theme().name }}</span>
            </div>
          </div>
          <div class="preview-canvas mt-4" tabindex="0" aria-label="Card composition">
            @for (card of s.cards; track card.uid) {
              <figure
                class="preview-tile"
                [class.preview-tile--wide]="isWidePreview(card)"
                [class.preview-tile--selected]="s.selectedUid === card.uid"
                [attr.data-card]="card.card"
              >
                <figcaption>
                  <button
                    type="button"
                    class="preview-tile__select"
                    [attr.aria-label]="'Edit ' + cardLabel(card.card) + ' from preview'"
                    [attr.aria-pressed]="s.selectedUid === card.uid"
                    (click)="editCard(card.uid)"
                  >
                    <span class="preview-tile__index">{{ $index + 1 }}</span>
                    <span class="min-w-0 break-words">{{ cardLabel(card.card) }}</span>
                    @if (s.selectedUid === card.uid) {
                      <span class="preview-tile__editing" aria-hidden="true">Editing</span>
                    }
                  </button>
                </figcaption>
                <sigil-preview
                  class="block min-w-0 w-full"
                  [card]="card"
                  [snapshot]="snapshot()"
                  [theme]="theme()"
                />
              </figure>
            } @empty {
              <div class="preview-empty">
                <h3>No cards in this pack</h3>
                <p>Add a card in the pack settings to preview it here.</p>
              </div>
            }
          </div>
        </section>
      </div>
    </div>`,
})
export class StudioPage {
  state = pack;
  ids = CARD_IDS;
  private headerObserver?: ResizeObserver;
  private injector = inject(Injector);
  selectedPosition = computed(() => {
    const state = pack();
    return state.cards.findIndex((card) => card.uid === state.selectedUid);
  });
  selectedUid = computed(() => pack().selectedUid);
  constructor() {
    afterNextRender(() => {
      const header = document.querySelector("header");
      const workbench = document.querySelector<HTMLElement>(".studio-workbench");
      if (!header || !workbench) return;
      const size = () => {
        workbench.style.setProperty(
          "--studio-sticky-top",
          header.getBoundingClientRect().height + 12 + "px",
        );
        this.revealSelectedPreview();
      };
      size();
      this.headerObserver = new ResizeObserver(size);
      this.headerObserver.observe(header);
    });
    afterRenderEffect(() => {
      this.selectedUid();
      this.selectedPosition();
      this.revealSelectedPreview();
    });
  }
  private revealSelectedPreview() {
    if (!window.matchMedia("(min-width: 1024px) and (min-height: 550px)").matches) return;
    const canvas = document.querySelector<HTMLElement>(".preview-canvas");
    const tile = document.querySelector<HTMLElement>(".preview-tile--selected");
    if (!canvas || !tile) return;
    const viewport = canvas.getBoundingClientRect();
    const card = tile.getBoundingClientRect();
    if (card.top < viewport.top || card.bottom > viewport.bottom) {
      canvas.scrollTo({
        top: canvas.scrollTop + card.top - viewport.top - 12,
        behavior: "auto",
      });
    }
  }
  editCard(uid: string) {
    pack().setSelectedUid(uid);
    // Move only the page, never the independently scrolling composition.
    afterNextRender(
      () => {
        const section = document.getElementById("card-options");
        if (!section) return;
        const header = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
        const dock = document.querySelector<HTMLElement>(".studio-mobile-preview");
        const dockHeight = dock?.offsetHeight ?? 0;
        const top = Math.max(
          0,
          window.scrollY + section.getBoundingClientRect().top - header - dockHeight - 24,
        );
        window.scrollTo({ top, behavior: "auto" });
        this.revealSelectedPreview();
      },
      { injector: this.injector },
    );
  }
  jumpToPreview(event: Event) {
    event.preventDefault();
    const preview = document.getElementById("pack-preview");
    if (!preview) return;
    const headerBottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    window.scrollTo({
      top: Math.max(0, window.scrollY + preview.getBoundingClientRect().top - headerBottom - 12),
      behavior: "auto",
    });
    preview.focus({ preventScroll: true });
  }
  isWidePreview(card: PackCard) {
    if (card.card === "heatmap") {
      const weeks = Number(card.params.weeks ?? 26);
      return Number.isFinite(weeks) && weeks > 34;
    }
    return card.card === "skyline" || card.card === "banner";
  }
  usedCards = computed(() => new Set(pack().cards.map((card) => card.card)));
  cardOptions = computed(() =>
    CARD_IDS.map((id) => ({
      id,
      label: this.cardLabel(id) + (this.isAdded(id) ? " · Added" : ""),
      disabled: this.isAdded(id),
    })),
  );
  themes = Object.values(BUILTIN_THEMES);
  colors = ["accent", "bg"] as const;
  formats = [
    { id: "markdown", label: "Markdown" },
    { id: "html", label: "HTML" },
    { id: "url", label: "URLs" },
  ] as const;
  configured = ENV.HAS_RENDER_API;
  draft = pack().user;
  selected = computed(() => pack().cards.find((c) => c.uid === pack().selectedUid));
  selectedKind = computed(() => this.selected()?.card);
  fields = computed(() => {
    const kind = this.selectedKind();
    return kind ? fieldsFor(kind) : [];
  });
  themeId = computed(() => pack().theme);
  overrides = computed(() => pack().overrides);
  theme = computed(() => resolveTheme(this.themeId(), this.overrides()));
  handle = computed(() => pack().user);
  live = computed(() => snapshots().get(this.handle().toLowerCase()));
  snapshot = computed(() => this.live() ?? getDemoSnapshot(this.handle()));
  snippet = computed(() => exportPack(pack(), renderOrigin()));
  file = computed(() =>
    createSnippetDownload(pack().user, pack().cards.length, pack().exportFormat, this.snippet()),
  );
  removed: { card: PackCard; index: number } | null = null;
  loading = signal(false);
  error = signal("");
  controller?: AbortController;
  get valid() {
    return GITHUB_LOGIN_RE.test(this.draft.trim());
  }
  async load() {
    if (!this.valid) return;
    this.controller?.abort();
    const controller = (this.controller = new AbortController());
    const handle = (this.draft = this.draft.trim());
    pack().setUser(handle);
    this.error.set("");
    this.loading.set(true);
    try {
      const data = await fetchSnapshot(handle, controller.signal, { force: true });
      if (!controller.signal.aborted)
        snapshots.update((map) => new Map(map).set(handle.toLowerCase(), data));
    } catch (e) {
      if (!controller.signal.aborted)
        this.error.set(
          e instanceof SnapshotError
            ? e.kind === "not_found"
              ? "No GitHub user named “" + handle + "”. Check the spelling."
              : e.message
            : "Could not load profile. Try again.",
        );
    } finally {
      if (!controller.signal.aborted) this.loading.set(false);
    }
  }
  ngOnDestroy() {
    this.headerObserver?.disconnect();
    this.controller?.abort();
  }
  restoreDefaults() {
    this.controller?.abort();
    this.loading.set(false);
    this.error.set("");
    pack().reset();
    this.draft = pack().user;
    this.removed = null;
  }
  colorChange(key: "bg" | "accent", value: string) {
    if (HEX_RE.test(value)) pack().setOverride(key, value);
  }
  clearColor(key: "bg" | "accent") {
    pack().setOverride(key, null);
  }
  change(c: PackCard, key: string, value: string) {
    pack().updateParams(c.uid, { [key]: value });
  }
  cardLabel(id: string) {
    return id
      .split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  }
  numericValue(c: PackCard, key: string, fallback: string): number | null {
    const raw = c.params[key] ?? fallback;
    return raw === "" || !Number.isFinite(Number(raw)) ? null : Number(raw);
  }
  isAdded(id: CardId) {
    return this.usedCards().has(id);
  }
  undoRemoval() {
    const item = this.removed;
    if (!item || this.isAdded(item.card.card)) return;
    pack().restoreCard(item.card, item.index);
    this.removed = null;
  }
  addCard(id: string, chooser: VqSelect) {
    if (!id) return;
    if (this.ids.includes(id as CardId) && !this.isAdded(id as CardId)) {
      pack().addCard(id as CardId);
    }
    // Reset the chooser's public model after the one-shot action so the user
    // can add another card without clearing a selected value first.
    chooser.value.set("");
  }
  move(uid: string, direction: -1 | 1) {
    const current = pack();
    const index = current.cards.findIndex((card) => card.uid === uid);
    if (index >= 0) current.moveCard(index, index + direction);
  }
  remove(uid: string) {
    // A second action can run before Angular refreshes the keyed rows. Resolve
    // the position and card parameters from the live pack, not the rendered row.
    const current = pack();
    const index = current.cards.findIndex((card) => card.uid === uid);
    const card = current.cards[index];
    if (!card) return;
    this.removed = { card, index };
    current.removeCard(uid);
  }
  save() {
    const file = this.file();
    if (file) download(file.filename, file.content);
  }
}
