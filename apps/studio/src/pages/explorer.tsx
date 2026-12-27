import { useEffect, useRef, useState } from "react";
import { AppShell } from "../components/layout/AppShell.js";
import { SectionTitle } from "../components/ui/SectionTitle.js";
import { CodeBlock } from "../components/ui/CodeBlock.js";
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

export function ExplorerPage() {
  const [username, setUsername] = useState("");
  const [selected, setSelected] = useState<EndpointId>("profile");
  const [requestedPage, setRequestedPage] = useState(1);
  const [result, setResult] = useState<ExplorerResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [blockedUntil, setBlockedUntil] = useState<number | null>(() =>
    explorerCooldown !== null && explorerCooldown > Date.now() ? explorerCooldown : null,
  );
  const gate = useRef(new ExplorerRequestGate());
  const login = normalizeExplorerLogin(username);
  const endpoint = PUBLIC_ENDPOINTS.find((entry) => entry.id === selected)!;
  const blocked = blockedUntil !== null;

  useEffect(() => {
    const requestGate = gate.current;
    return () => requestGate.cancel();
  }, []);

  useEffect(() => {
    if (blockedUntil === null) return;
    const timer = window.setTimeout(
      () => {
        if (blockedUntil <= Date.now()) {
          explorerCooldown = null;
          setBlockedUntil(null);
        }
      },
      Math.min(2_147_483_647, Math.max(0, blockedUntil - Date.now())),
    );
    return () => window.clearTimeout(timer);
  }, [blockedUntil]);

  function clearResult() {
    gate.current.cancel();
    setLoading(false);
    setResult(null);
    setRequestedPage(1);
    setError("");
  }

  function selectEndpoint(id: EndpointId) {
    clearResult();
    setSelected(id);
  }

  async function request(page: number) {
    if (
      !login ||
      blocked ||
      loading ||
      (explorerCooldown !== null && explorerCooldown > Date.now())
    )
      return;
    const controller = gate.current.begin();
    setLoading(true);
    setRequestedPage(page);
    setResult(null);
    setError("");
    try {
      const response = await fetchPublicEndpoint(login, selected, page, controller.signal);
      if (!gate.current.accepts(controller)) return;
      setResult(response);
      if (response.blockedUntil !== null) {
        explorerCooldown = response.blockedUntil;
        setBlockedUntil(response.blockedUntil);
      }
    } catch {
      if (gate.current.accepts(controller)) {
        setError("Could not reach GitHub. Check your connection and try again.");
      }
    } finally {
      if (gate.current.accepts(controller)) setLoading(false);
    }
  }

  function download() {
    if (!result) return;
    const url = URL.createObjectURL(
      new Blob([result.body], { type: result.isJson ? "application/json" : "text/plain" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `sigil-${result.login}-${result.endpoint}-${result.page}.${result.isJson ? "json" : "txt"}`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const path = login
    ? buildExplorerRequest(login, selected, requestedPage).pathname +
      buildExplorerRequest(login, selected, requestedPage).search
    : `/users/{username}${endpoint.suffix}`;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <SectionTitle
          as="h1"
          kicker="Developer notebook"
          description="Explore actual public GitHub REST responses, one endpoint at a time. No signup or token required."
        >
          GitHub API Explorer
        </SectionTitle>
        <div className="notebook-card my-6 p-4 sm:p-6">
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              void request(error || (result && result.kind !== "ok") ? requestedPage : 1);
            }}
          >
            <div className="min-w-0 flex-1">
              <label htmlFor="github-login" className="block text-sm font-medium">
                GitHub username
              </label>
              <input
                id="github-login"
                className="notebook-field mt-2 w-full"
                value={username}
                placeholder="octocat"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={username.length > 0 && !login}
                aria-describedby="login-hint"
                onChange={(event) => {
                  clearResult();
                  setUsername(event.target.value);
                }}
              />
              <p id="login-hint" className="mt-2 text-xs text-warm-grey">
                {username.length > 0 && !login
                  ? "Use a valid GitHub username (letters, digits, single hyphens; up to 39 characters)."
                  : "Only public information returned by GitHub is shown."}
              </p>
            </div>
            <button
              className="notebook-btn notebook-btn--primary"
              type="submit"
              disabled={!login || loading || blocked}
            >
              {loading ? "Loading…" : `Load ${endpoint.label}`}
            </button>
          </form>
          <div className="mt-4 lg:hidden">
            <label htmlFor="endpoint-picker" className="text-sm font-medium">
              Public endpoint
            </label>
            <select
              id="endpoint-picker"
              className="notebook-field mt-2 w-full"
              value={selected}
              onChange={(event) => selectEndpoint(event.target.value as EndpointId)}
            >
              {ENDPOINT_GROUPS.map((group) => (
                <optgroup label={group} key={group}>
                  {PUBLIC_ENDPOINTS.filter((entry) => entry.group === group).map((entry) => (
                    <option value={entry.id} key={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>
        <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <aside
            className="notebook-card hidden self-start p-4 lg:block"
            aria-label="Public endpoints"
          >
            <h2 className="font-display text-xl">Endpoints</h2>
            <p className="mt-1 text-sm text-warm-grey">
              {PUBLIC_ENDPOINTS.length} public GET operations
            </p>
            {ENDPOINT_GROUPS.map((group) => (
              <section key={group} className="mt-5">
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-warm-grey">
                  {group}
                </h3>
                {PUBLIC_ENDPOINTS.filter((entry) => entry.group === group).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    aria-pressed={entry.id === selected}
                    onClick={() => selectEndpoint(entry.id)}
                    className={`flex min-h-11 w-full flex-col justify-center rounded-lg border p-2 text-left text-sm ${entry.id === selected ? "border-terracotta-ink bg-blush text-charcoal" : "border-transparent text-warm-grey hover:bg-sage hover:text-charcoal"}`}
                  >
                    <span>{entry.label}</span>
                    <span className="font-mono text-xs">
                      GET {entry.suffix || "/users/{username}"}
                    </span>
                  </button>
                ))}
              </section>
            ))}
          </aside>
          <section className="notebook-card min-w-0 p-4 sm:p-6" aria-label="Request and response">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl">{endpoint.label}</h2>
                <p className="mt-1 text-sm text-warm-grey">{endpoint.description}</p>
              </div>
              <a
                href={endpointDocumentation(selected)}
                target="_blank"
                rel="noreferrer"
                className="notebook-btn notebook-btn--secondary"
              >
                GitHub docs
              </a>
            </div>
            <div className="my-4 flex flex-wrap items-start gap-2 rounded-lg border border-line p-3 font-mono text-sm">
              <span className="font-semibold text-verdigris">GET</span>
              <span className="min-w-0 break-all">{path}</span>
            </div>
            <p className="text-xs text-warm-grey">
              Host: api.github.com · Anonymous requests · 30 items per list page
            </p>
            {blockedUntil !== null && (
              <p className="mt-4 rounded-lg border border-line bg-blush p-3 text-sm" role="status">
                Requests paused until {new Date(blockedUntil).toLocaleTimeString()}. No automatic
                retry.
              </p>
            )}
            <div role="status" aria-live="polite" className="mt-5 text-sm">
              {loading && "Waiting for GitHub…"}
              {error && <p className="text-crimson">{error}</p>}
              {!result &&
                !loading &&
                !error &&
                "Choose an endpoint and press Load to fetch its real response."}
              {result && (
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`font-mono font-medium ${result.kind === "ok" ? "text-verdigris" : "text-crimson"}`}
                  >
                    HTTP {result.status}
                  </span>
                  <span>{outcome[result.kind]}</span>
                  {result.itemCount !== null && <span>{result.itemCount} items</span>}
                </div>
              )}
            </div>
            {result && (
              <div className="mt-4 min-w-0 space-y-4">
                <p className="text-sm text-warm-grey">
                  GitHub quota: {result.remaining ?? "unknown"} / {result.rateLimit ?? "unknown"}{" "}
                  remaining
                  {result.resetAt !== null &&
                    ` · Resets ${new Date(result.resetAt).toLocaleTimeString()}`}
                </p>
                {result.itemCount === 0 && result.kind === "ok" && (
                  <p className="text-sm">No public items on this page.</p>
                )}
                <CodeBlock
                  key={`${result.login}-${result.endpoint}-${result.page}`}
                  code={result.body}
                  label={result.isJson ? "Raw JSON response" : "Raw response"}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="notebook-btn notebook-btn--secondary"
                    onClick={download}
                  >
                    Download response
                  </button>
                  {endpoint.paginated && result.kind === "ok" && (
                    <>
                      <button
                        type="button"
                        className="notebook-btn notebook-btn--secondary"
                        disabled={blocked || result.page <= 1}
                        onClick={() => void request(result.page - 1)}
                      >
                        Previous
                      </button>
                      <span className="font-mono text-xs">Page {result.page}</span>
                      <button
                        type="button"
                        className="notebook-btn notebook-btn--secondary"
                        disabled={blocked || !result.hasNext}
                        onClick={() => void request(result.page + 1)}
                      >
                        Next
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
        <p className="mt-6 text-sm leading-relaxed text-warm-grey">
          Covers {PUBLIC_ENDPOINTS.length} username-only public REST endpoints. No private or
          authenticated data, no arbitrary URLs, no background requests. GitHub may expose public
          email or public key records; these are not private credentials. Unauthenticated quota is
          shared by IP (normally 60 requests per hour); public events may be delayed or capped.
        </p>
      </div>
    </AppShell>
  );
}
