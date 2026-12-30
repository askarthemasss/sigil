import {
  buildExplorerRequest,
  endpointDocumentation,
  ENDPOINT_GROUPS,
  ExplorerRequestGate,
  fetchPublicEndpoint,
  normalizeExplorerLogin,
  PUBLIC_ENDPOINTS,
  type EndpointId,
  type ExplorerResponse,
} from "../services/github-explorer.js";

// Keep confirmed quota pauses across explorer route remounts (no user data stored).
let explorerCooldown: number | null = null;

const outcome: Record<ExplorerResponse["kind"], string> = {
  ok: "Response received",
  not_found: "User or endpoint not found.",
  forbidden: "GitHub denied access to this request.",
  rate_limit: "GitHub rate limited this request.",
  http_error: "GitHub returned an HTTP error.",
  invalid_response: "GitHub returned a non-JSON response.",
};

import { Component, signal } from "@angular/core";
import { VqInput, VqButton, VqSelect } from "velqora-ui";
import { CodeBlock, download } from "../components/shared.js";
@Component({
  imports: [CodeBlock, VqInput, VqButton, VqSelect],
  template: ` <div class="page">
    <p class="notebook-kicker">Developer notebook</p>
    <h1>GitHub API Explorer</h1>
    <p class="notebook-lede">
      Explore actual public GitHub REST responses, one endpoint at a time. No signup or token
      required.
    </p>
    <div class="notebook-card my-6 p-5">
      <form
        class="sigil-form-row"
        autocapitalize="none"
        spellcheck="false"
        (submit)="
          $event.preventDefault();
          request(error() || (result() && result()?.kind !== 'ok') ? page : 1)
        "
      >
        <vq-input
          id="github-login"
          label="GitHub username"
          autocomplete="off"
          placeholder="octocat"
          [limit]="39"
          [value]="username"
          (valueChange)="clear(); username = $event"
          [invalid]="!!username && !login"
          errorText="Use a valid GitHub username (letters, digits, single hyphens, up to 39 characters)."
          hint="Only public information returned by GitHub is shown."
        />
        <vq-button
          class="form-action"
          type="submit"
          shape="pill"
          [block]="true"
          [busy]="loading()"
          busyText="Loading…"
          [disabled]="!login || blocked() !== null"
        >
          Load {{ endpoint.label }}
        </vq-button>
      </form>
      <div class="mt-4 lg:hidden">
        <vq-select
          id="endpoint-picker"
          label="Public endpoint"
          [options]="endpointOptions"
          [value]="selected"
          [required]="true"
          [searchable]="true"
          searchPlaceholder="Search public endpoints"
          (valueChange)="select($event)"
        />
      </div>
    </div>
    <div class="grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <aside aria-label="Public endpoints" class="hidden lg:block notebook-card p-5">
        <h2>Endpoints</h2>
        @for (group of groups; track group.name) {
          <h3 class="notebook-kicker mt-5 mb-2">{{ group.name }}</h3>
          @for (e of group.items; track e.id) {
            <button
              class="block w-full rounded-lg p-3 text-left hover:bg-blush"
              [class.bg-blush]="selected === e.id"
              [attr.aria-pressed]="selected === e.id"
              (click)="select(e.id)"
            >
              {{ e.label }}
              <span class="block font-mono text-xs">GET {{ e.suffix || example }}</span>
            </button>
          }
        }
      </aside>
      <section
        aria-label="Request and response"
        class="notebook-card min-w-0 p-5 space-y-4 self-start"
      >
        <div class="row">
          <h2>{{ endpoint.label }}</h2>
          <a
            class="notebook-btn notebook-btn--secondary"
            target="_blank"
            rel="noreferrer"
            [href]="docs(selected)"
            >GitHub docs</a
          >
        </div>
        <p>{{ endpoint.description }}</p>
        <div class="notebook-code break-all">
          GET <span>{{ path }}</span>
        </div>
        <p class="text-xs">Host: api.github.com · Anonymous requests · 30 items per list page</p>
        @if (blocked(); as until) {
          <p role="status">Requests paused until {{ time(until) }}. No automatic retry.</p>
        }
        <div role="status">
          @if (loading()) {
            Waiting for GitHub…
          } @else if (error()) {
            <p class="text-crimson">{{ error() }}</p>
          } @else if (result(); as r) {
            <span>HTTP {{ r.status }}</span> · {{ outcomes[r.kind] }}
            @if (r.itemCount !== null) {
              · {{ r.itemCount }} items
            }
          } @else {
            Choose an endpoint and press Load to fetch its real response.
          }
        </div>
        @if (result(); as r) {
          <p>
            GitHub quota: {{ r.remaining ?? "unknown" }} / {{ r.rateLimit ?? "unknown" }} remaining
            @if (r.resetAt !== null) {
              · Resets {{ time(r.resetAt) }}
            }
          </p>
          @if (r.itemCount === 0 && r.kind === "ok") {
            <p>No public items on this page.</p>
          }
          <sigil-code [code]="r.body" [label]="r.isJson ? 'Raw JSON response' : 'Raw response'" />
          <div class="row">
            <vq-button shape="pill" variant="outline" (pressed)="save(r)">
              Download {{ r.isJson ? "JSON" : "text" }}
            </vq-button>
            @if (endpoint.paginated && r.kind === "ok") {
              <div class="row">
                <vq-button
                  shape="pill"
                  variant="outline"
                  [disabled]="!!blocked() || r.page <= 1"
                  (pressed)="request(r.page - 1)"
                  >Previous</vq-button
                >
                Page {{ r.page }}
                <vq-button
                  shape="pill"
                  variant="outline"
                  [disabled]="!!blocked() || !r.hasNext"
                  (pressed)="request(r.page + 1)"
                  >Next</vq-button
                >
              </div>
            }
          </div>
        }
      </section>
    </div>
  </div>`,
})
export class ExplorerPage {
  groups = ENDPOINT_GROUPS.map((name) => ({
    name,
    items: PUBLIC_ENDPOINTS.filter((e) => e.group === name),
  }));
  endpointOptions = this.groups.flatMap((group) =>
    group.items.map((e) => ({ id: e.id, label: group.name + " — " + e.label })),
  );
  example = "/users/{username}";
  username = "";
  selected: EndpointId = "profile";
  page = 1;
  result = signal<ExplorerResponse | null>(null);
  loading = signal(false);
  error = signal("");
  blocked = signal<number | null>(null);
  docs = endpointDocumentation;
  outcomes = outcome;
  gate = new ExplorerRequestGate();
  timer?: number;
  constructor() {
    this.schedule();
  }
  schedule() {
    const until = explorerCooldown;
    if (until && until > Date.now()) {
      this.blocked.set(until);
      this.timer = window.setTimeout(
        () => this.schedule(),
        Math.min(2147483647, until - Date.now()),
      );
    } else {
      this.blocked.set(null);
      explorerCooldown = null;
    }
  }
  ngOnDestroy() {
    this.gate.cancel();
    clearTimeout(this.timer);
  }
  time(n: number) {
    return new Date(n).toLocaleTimeString();
  }
  get login() {
    return normalizeExplorerLogin(this.username);
  }
  get endpoint() {
    return PUBLIC_ENDPOINTS.find((e) => e.id === this.selected)!;
  }
  get path() {
    if (!this.login) return this.example + this.endpoint.suffix;
    const url = buildExplorerRequest(this.login, this.selected, this.page);
    return url.pathname + url.search;
  }
  clear() {
    this.gate.cancel();
    this.loading.set(false);
    this.error.set("");
    this.result.set(null);
    this.page = 1;
  }
  select(value: string) {
    const endpoint = PUBLIC_ENDPOINTS.find((e) => e.id === value);
    if (!endpoint) return;
    this.clear();
    this.selected = endpoint.id;
  }
  async request(page: number) {
    const login = this.login;
    if (!login || this.loading() || this.blocked()) return;
    this.clear();
    this.page = page;
    const controller = this.gate.begin();
    this.loading.set(true);
    try {
      const response = await fetchPublicEndpoint(login, this.selected, page, controller.signal);
      if (!this.gate.accepts(controller)) return;
      this.result.set(response);
      if (response.blockedUntil !== null) {
        explorerCooldown = response.blockedUntil;
        this.schedule();
      }
    } catch {
      if (this.gate.accepts(controller))
        this.error.set("Could not reach GitHub. Check your connection and try again.");
    } finally {
      if (this.gate.accepts(controller)) this.loading.set(false);
    }
  }
  save(r: ExplorerResponse) {
    download(
      `sigil-${r.login}-${r.endpoint}-${r.page}.${r.isJson ? "json" : "txt"}`,
      r.body,
      r.isJson ? "application/json" : "text/plain",
    );
  }
}
