import { CodeBlock } from "../components/shared.js";
import { CARD_IDS } from "@sigil/core";
import { ENV } from "../lib/env.js";
import { renderOrigin } from "../lib/render-url.js";
import { Component } from "@angular/core";
@Component({
  imports: [CodeBlock],
  template: `
    <div class="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div class="mb-8 border-b border-line pb-6">
        <p class="notebook-kicker">Reference</p>
        <h1>Documentation</h1>
        <p class="notebook-lede">
          Embed SVG cards, tune query parameters, and read the versioned JSON API.
        </p>
      </div>

      <nav aria-label="On this page" class="mb-10">
        <ul class="flex flex-wrap gap-2">
          @for (section of sections; track $index) {
            <li>
              <a
                href="#{{ section.id }}"
                class="notebook-chip min-h-11 font-sans text-sm not-italic transition-colors hover:border-line-strong hover:text-charcoal"
              >
                {{ section.label }}
              </a>
            </li>
          }
        </ul>
      </nav>

      @if (!configured) {
        <div
          role="status"
          class="notebook-card mb-10 flex items-start gap-3 border-gold/40 bg-gold/10 px-4 py-3"
        >
          <p class="text-sm leading-relaxed text-soft-black">
            This build has no render Worker configured. The URLs below use the placeholder host
            <code class="notebook-inline-code">{{ origin }}</code> and will not return images or
            JSON. Set <code class="notebook-inline-code">VITE_RENDER_API_URL</code>
            to your deployment before using them.
          </p>
        </div>
      }

      <div class="flex flex-col gap-14">
        <section id="endpoints" class="flex flex-col gap-4">
          <h2>
            <span class="inline-flex items-center gap-2">
              <span>Card image endpoints</span>
            </span>
          </h2>
          <p class="notebook-body max-w-2xl">
            The render Worker serves cards as native SVG. Point
            <code class="notebook-inline-code">VITE_RENDER_API_URL</code> at your deployment, then
            embed the URLs in Markdown, HTML, or a static site.
          </p>

          <div class="notebook-card p-4">
            <code class="font-mono text-sm font-semibold text-terracotta-ink">
              GET /c/:kind/:username
            </code>
            <p class="notebook-body mt-2">
              Available kinds:
              <span class="font-mono text-sm text-charcoal">
                {{ kinds }}
              </span>
              .
            </p>
          </div>
        </section>

        <section id="parameters" class="flex flex-col gap-4">
          <h2>
            <span class="inline-flex items-center gap-2">
              <span>Common query parameters</span>
            </span>
          </h2>

          <div class="notebook-table-wrap">
            <table class="notebook-table">
              <caption>
                Parameters accepted by every card endpoint.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Param</th>
                  <th scope="col">Type</th>
                  <th scope="col">Default</th>
                  <th scope="col">Description</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="font-mono text-terracotta-ink">theme</td>
                  <td>string</td>
                  <td>&quot;obsidian&quot;</td>
                  <td class="font-sans">
                    Theme identifier (obsidian, monolith, verdigris, paper, tidepool, sandstone)
                  </td>
                </tr>
                <tr>
                  <td class="font-mono text-terracotta-ink">animate</td>
                  <td>0 | 1</td>
                  <td>1</td>
                  <td class="font-sans">Enable or disable CSS animations and hover transitions</td>
                </tr>
                <tr>
                  <td class="font-mono text-terracotta-ink">hide_border</td>
                  <td>0 | 1</td>
                  <td>0</td>
                  <td class="font-sans">Hide the outer 1px card border</td>
                </tr>
                <tr>
                  <td class="font-mono text-terracotta-ink">radius</td>
                  <td>number (0..24)</td>
                  <td>Theme default</td>
                  <td class="font-sans">Custom corner border radius in pixels</td>
                </tr>
                <tr>
                  <td class="font-mono text-terracotta-ink">accent</td>
                  <td>hex (no #)</td>
                  <td>Theme default</td>
                  <td class="font-sans">Override primary accent color (e.g. ff6a2b)</td>
                </tr>
                <tr>
                  <td class="font-mono text-terracotta-ink">bg</td>
                  <td>hex (no #)</td>
                  <td>Theme default</td>
                  <td class="font-sans">Override card background color (e.g. 0b0a0c)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section id="embedding" class="flex flex-col gap-4">
          <h2>
            <span class="inline-flex items-center gap-2">
              <span>Embedding a card</span>
            </span>
          </h2>
          <p class="notebook-body max-w-2xl">
            Drop a themed card into any Markdown or HTML file. Built-in themes:
            <code class="notebook-inline-code">obsidian</code>,
            <code class="notebook-inline-code">monolith</code>,
            <code class="notebook-inline-code">verdigris</code>,
            <code class="notebook-inline-code">paper</code>,
            <code class="notebook-inline-code">tidepool</code>, and
            <code class="notebook-inline-code">sandstone</code>.
          </p>

          <sigil-code [code]="embedExample" label="embed example" />

          <p class="notebook-body max-w-2xl">
            If you would rather not depend on a Worker, the
            <a
              href="https://github.com/askarthemasss/sigil/tree/main/packages/action"
              target="_blank"
              rel="noreferrer"
              class="text-terracotta-ink underline decoration-gold/60 underline-offset-4 hover:decoration-gold"
            >
              GitHub Action
            </a>
            writes static SVG copies into your repository.
          </p>
        </section>

        <section id="json-api" class="flex flex-col gap-4">
          <h2>
            <span class="inline-flex items-center gap-2">
              <span>JSON API</span>
            </span>
          </h2>
          <p class="notebook-body max-w-2xl">
            Every route is served under <code class="notebook-inline-code">/v1</code>. The
            unversioned paths are kept as aliases, so existing embeds keep working. Every response
            carries <code class="notebook-inline-code">X-Sigil-Api-Version: 1</code>; additive
            fields do not bump the version, breaking changes do.
          </p>

          <div class="notebook-table-wrap">
            <table class="notebook-table">
              <caption>
                Versioned JSON endpoints and their cache lifetimes.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Endpoint</th>
                  <th scope="col">Returns</th>
                  <th scope="col">Cache</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="whitespace-nowrap font-mono text-terracotta-ink">
                    GET /v1/snapshot/:username
                  </td>
                  <td>Full normalized snapshot</td>
                  <td>30 min HTTP, 4 h fresh</td>
                </tr>
                <tr>
                  <td class="whitespace-nowrap font-mono text-terracotta-ink">GET /v1/themes</td>
                  <td>Builtin theme objects</td>
                  <td>1 hour</td>
                </tr>
                <tr>
                  <td class="whitespace-nowrap font-mono text-terracotta-ink">
                    GET /v1/c/:kind/:username
                  </td>
                  <td>SVG card</td>
                  <td>5 min</td>
                </tr>
                <tr>
                  <td class="whitespace-nowrap font-mono text-terracotta-ink">GET /v1/health</td>
                  <td>Status and API version</td>
                  <td>No cache</td>
                </tr>
              </tbody>
            </table>
          </div>

          <sigil-code [code]="curlExample" label="curl example" />

          <p class="notebook-body max-w-2xl">
            The snapshot body is versioned by its
            <code class="notebook-inline-code">schema</code> field. If a field is renamed or
            removed, <code class="notebook-inline-code">schema</code> increments and a new
            <code class="notebook-inline-code">/v2</code> prefix is added.
          </p>
        </section>
      </div>
    </div>
  `,
})
export class DocsPage {
  sections = [
    { id: "endpoints", label: "Endpoints" },
    { id: "parameters", label: "Parameters" },
    { id: "embedding", label: "Embedding" },
    { id: "json-api", label: "JSON API" },
  ];

  embedExample = `<img
  alt="GitHub overview for torvalds"
  src="${renderOrigin()}/c/overview/torvalds?theme=obsidian"
/>`;

  curlExample = `curl -s ${renderOrigin()}/v1/snapshot/torvalds \\
  | jq '{schema, login, years: (.years | length)}'`;

  origin = renderOrigin();
  configured = ENV.HAS_RENDER_API;
  kinds = CARD_IDS.join(", ");
}
