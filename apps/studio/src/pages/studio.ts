import { Component, computed, signal } from "@angular/core";
import { VqSelect } from "velqora-ui";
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
      };
    });
}

@Component({
  imports: [VqSelect, Preview, CodeBlock],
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
      <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div class="notebook-card divide-y divide-line min-w-0 lg:col-span-4">
          <section class="space-y-4 p-4">
            <div class="row">
              <h2>Pack settings</h2>
              <button
                #reset
                class="notebook-btn notebook-btn--secondary"
                (click)="dialog.showModal()"
              >
                Reset
              </button>
            </div>
            <dialog
              #dialog
              aria-labelledby="reset-heading"
              class="notebook-card m-auto p-6 max-w-[90vw] backdrop:bg-black/40"
            >
              <h2 id="reset-heading">Reset the pack to defaults?</h2>
              <p class="my-4">This clears your cards, theme, and color overrides.</p>
              <div class="row">
                <button class="notebook-btn" (click)="dialog.close()">Cancel</button
                ><button
                  class="notebook-btn notebook-btn--danger"
                  (click)="restoreDefaults(); dialog.close()"
                >
                  Reset pack
                </button>
              </div>
            </dialog>
            <form (submit)="$event.preventDefault(); load()">
              <label for="github-username" class="notebook-label">GitHub username</label>
              <div class="flex gap-2">
                <input
                  #user
                  id="github-username"
                  class="notebook-field min-w-0 flex-1"
                  [value]="draft"
                  (input)="draft = user.value"
                  autocomplete="off"
                  autocapitalize="none"
                  spellcheck="false"
                  maxlength="39"
                  [attr.aria-invalid]="!!draft.trim() && !valid"
                  aria-describedby="handle-hint"
                />
                <button
                  class="notebook-btn notebook-btn--primary"
                  [disabled]="!valid"
                  [attr.aria-busy]="loading()"
                >
                  Load
                </button>
              </div>
              <p id="handle-hint" class="text-xs mt-2">
                {{
                  draft.trim() && !valid
                    ? "Enter a valid GitHub username (letters, numbers, single hyphens)."
                    : "Press Load to fetch. Typing uses no GitHub requests."
                }}
              </p>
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
            <div class="grid grid-cols-2 gap-3">
              @for (key of colors; track key) {
                <div>
                  <label class="notebook-label" [for]="'override-' + key">{{
                    key === "bg" ? "Background" : "Accent"
                  }}</label>
                  <input
                    #color
                    class="notebook-field w-full"
                    [id]="'override-' + key"
                    [value]="drafts[key]"
                    (input)="colorChange(key, color.value)"
                    maxlength="7"
                    placeholder="#B87A5A"
                    [attr.aria-invalid]="invalidColor(key)"
                    [attr.aria-describedby]="invalidColor(key) ? key + '-error' : null"
                  />
                  @if (invalidColor(key)) {
                    <p [id]="key + '-error'" class="text-xs">Use a 6-digit hex value.</p>
                  }
                </div>
              }
            </div>
            @if (selected(); as c) {
              <h3 class="notebook-kicker">{{ c.card }} card options</h3>
              @for (field of fields(); track field.key) {
                @if (field.options.length) {
                  <vq-select
                    [label]="field.label"
                    [options]="field.options"
                    [value]="c.params[field.key] ?? field.fallback"
                    (valueChange)="change(c, field.key, $event)"
                  />
                } @else {
                  <label class="block capitalize"
                    >{{ field.label }}
                    <input
                      #param
                      class="notebook-field w-full"
                      [id]="'param-' + field.key"
                      [type]="field.numeric ? 'number' : 'text'"
                      step="any"
                      [value]="c.params[field.key] ?? field.fallback"
                      (input)="change(c, field.key, param.value)"
                  /></label>
                }
              }
            }
          </section>
          <section class="p-4 space-y-3">
            <h2>Pack cards</h2>
            <label for="add-card" class="notebook-label">Add a card to the pack</label>
            <select
              #add
              id="add-card"
              class="notebook-field w-full"
              (change)="addCard(add.value); add.value = ''"
            >
              <option disabled selected value="">Add a card…</option>
              @for (id of ids; track id) {
                <option [value]="id">{{ id }}</option>
              }
            </select>
            @for (c of s.cards; track c.uid) {
              <div
                class="pack-row rounded-lg border border-line"
                [class.bg-blush]="s.selectedUid === c.uid"
              >
                <button
                  class="min-w-0 break-words text-left px-2 text-sm"
                  [attr.aria-pressed]="s.selectedUid === c.uid"
                  (click)="s.setSelectedUid(c.uid)"
                >
                  {{ c.card }}
                </button>
                <button
                  [attr.aria-label]="'Move ' + c.card + ' up'"
                  [disabled]="$first"
                  (click)="move(c.uid, -1)"
                >
                  ↑
                </button>
                <button
                  [attr.aria-label]="'Move ' + c.card + ' down'"
                  [disabled]="$last"
                  (click)="move(c.uid, 1)"
                >
                  ↓
                </button>
                <button [attr.aria-label]="'Remove ' + c.card" (click)="remove(c.uid)">×</button>
              </div>
            } @empty {
              <p>Add a card to start your pack.</p>
            }
            @if (removed; as item) {
              <div role="status" class="row">
                {{ item.card.card }} removed
                <button
                  class="notebook-btn"
                  (click)="s.restoreCard(item.card, item.index); removed = null"
                >
                  Undo
                </button>
              </div>
            }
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
            <button
              class="notebook-btn notebook-btn--secondary w-full"
              [disabled]="!file()"
              (click)="save()"
            >
              Download snippet
            </button>
            @if (!configured) {
              <p class="text-sm">
                These URLs use a placeholder host. Set
                <code class="break-all">VITE_RENDER_API_URL</code> before copying.
              </p>
            }
          </section>
        </div>
        <section class="notebook-card min-w-0 p-4 sm:p-6 lg:col-span-8">
          <div class="row border-b border-line pb-3">
            <h2>Pack preview ({{ s.cards.length }} cards)</h2>
            @if (!live()) {
              <span class="notebook-chip">Sample</span>
            }
            <span class="text-xs break-all">&#64;{{ s.user }} · {{ theme().name }}</span>
          </div>
          <div class="preview-canvas mt-4">
            @for (card of s.cards; track card.uid) {
              <sigil-preview
                class="block w-full max-w-[520px]"
                [card]="card"
                [snapshot]="snapshot()"
                [theme]="theme()"
              />
            } @empty {
              <div>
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
  themes = Object.values(BUILTIN_THEMES);
  colors = ["accent", "bg"] as const;
  formats = [
    { id: "markdown", label: "Markdown" },
    { id: "html", label: "HTML" },
    { id: "url", label: "URLs" },
  ] as const;
  configured = ENV.HAS_RENDER_API;
  draft = pack().user;
  drafts = { accent: pack().overrides.accent ?? "", bg: pack().overrides.bg ?? "" };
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
    this.controller?.abort();
  }
  restoreDefaults() {
    this.controller?.abort();
    this.loading.set(false);
    this.error.set("");
    pack().reset();
    this.draft = pack().user;
    this.drafts = { accent: "", bg: "" };
    this.removed = null;
  }
  normalized(value: string) {
    return value.trim().replace(/^#?/, "#");
  }
  invalidColor(key: "bg" | "accent") {
    const value = this.drafts[key];
    return !!value.trim() && !HEX_RE.test(this.normalized(value));
  }
  colorChange(key: "bg" | "accent", value: string) {
    this.drafts[key] = value;
    if (!this.invalidColor(key))
      pack().setOverride(key, value.trim() ? this.normalized(value) : null);
  }
  change(c: PackCard, key: string, value: string) {
    pack().updateParams(c.uid, { [key]: value });
  }
  addCard(id: string) {
    if (id) pack().addCard(id as CardId);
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
