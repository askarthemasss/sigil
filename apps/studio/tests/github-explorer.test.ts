import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildExplorerRequest,
  ExplorerRequestGate,
  fetchPublicEndpoint,
  normalizeExplorerLogin,
  PUBLIC_ENDPOINTS,
  type EndpointId,
} from "../src/services/github-explorer.js";

afterEach(() => vi.unstubAllGlobals());

const response = (body: string, status = 200, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers });

describe("GitHub public API explorer", () => {
  it("allows only fixed username endpoints and validated manual pages", () => {
    expect(normalizeExplorerLogin(" Octocat ")).toBe("Octocat");
    for (const invalid of [
      "",
      "../octocat",
      "a/b",
      "a--b",
      "-octo",
      "octo-",
      "a?x=1",
      "a%2Fb",
      "a".repeat(40),
    ]) {
      expect(normalizeExplorerLogin(invalid)).toBeNull();
      expect(() => buildExplorerRequest(invalid, "profile")).toThrow();
    }
    for (const endpoint of PUBLIC_ENDPOINTS) {
      const url = buildExplorerRequest("octocat", endpoint.id);
      expect(url.origin).toBe("https://api.github.com");
      expect(url.pathname).toBe(`/users/octocat${endpoint.suffix}`);
      expect(url.search).toBe(endpoint.paginated ? "?per_page=30&page=1" : "");
    }
    expect(buildExplorerRequest("octocat", "repositories", 2).search).toBe("?per_page=30&page=2");
    for (const invalid of [0, -1, 1.2, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => buildExplorerRequest("octocat", "repositories", invalid)).toThrow();
    }
    expect(() => buildExplorerRequest("octocat", "profile", 2)).toThrow();
    expect(() => buildExplorerRequest("octocat", "https://example.com" as EndpointId)).toThrow();
  });

  it("fetches one public, credential-free GET and retains exact response text", async () => {
    const raw = '[{"id":9007199254740993,"name":"fixture"}]';
    const fetch = vi.fn(async () =>
      response(raw, 200, {
        link: '<https://example.test/not-followed>; rel="next", <https://api.github.com/users/octocat/repos?page=6>; rel="last"',
        "x-ratelimit-limit": "60",
        "x-ratelimit-remaining": "59",
        "x-ratelimit-reset": "2000000000",
      }),
    );
    vi.stubGlobal("fetch", fetch);
    const signal = new AbortController().signal;
    const result = await fetchPublicEndpoint("octocat", "repositories", 2, signal);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      new URL("https://api.github.com/users/octocat/repos?per_page=30&page=2"),
      expect.objectContaining({
        method: "GET",
        credentials: "omit",
        redirect: "error",
        signal,
        headers: { Accept: "application/vnd.github+json" },
      }),
    );
    expect(result).toMatchObject({
      status: 200,
      body: raw,
      itemCount: 1,
      isJson: true,
      hasNext: true,
      page: 2,
      remaining: 59,
      rateLimit: 60,
      resetAt: 2000000000000,
      blockedUntil: null,
      kind: "ok",
    });
  });

  it("distinguishes empty lists, not-found, forbidden, HTTP errors and malformed bodies", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response("[]"))
      .mockResolvedValueOnce(response('{"message":"Not Found"}', 404))
      .mockResolvedValueOnce(response('{"message":"Forbidden"}', 403))
      .mockResolvedValueOnce(response('{"message":"Unavailable"}', 503))
      .mockResolvedValueOnce(response("<html>upstream error</html>"));
    vi.stubGlobal("fetch", fetch);
    const signal = new AbortController().signal;
    await expect(fetchPublicEndpoint("octocat", "gists", 1, signal)).resolves.toMatchObject({
      kind: "ok",
      itemCount: 0,
      hasNext: false,
      body: "[]",
    });
    for (const [kind, status] of [
      ["not_found", 404],
      ["forbidden", 403],
      ["http_error", 503],
      ["invalid_response", 200],
    ]) {
      await expect(fetchPublicEndpoint("octocat", "profile", 1, signal)).resolves.toMatchObject({
        kind,
        status,
      });
    }
    expect(fetch).toHaveBeenCalledTimes(5);
  });

  it("reports primary and secondary limits without automatic retries, including an exhausted successful response", async () => {
    const future = Math.ceil(Date.now() / 1000) + 120;
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        response('{"message":"Too many requests"}', 429, { "retry-after": "120" }),
      )
      .mockResolvedValueOnce(
        response('{"message":"You have exceeded a secondary rate limit"}', 403),
      )
      .mockResolvedValueOnce(
        response("{}", 200, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(future) }),
      );
    vi.stubGlobal("fetch", fetch);
    const signal = new AbortController().signal;
    for (const status of [429, 403]) {
      const result = await fetchPublicEndpoint("octocat", "profile", 1, signal);
      expect(result).toMatchObject({ kind: "rate_limit", status });
      expect(result.blockedUntil).toBeGreaterThan(Date.now());
    }
    await expect(fetchPublicEndpoint("octocat", "profile", 1, signal)).resolves.toMatchObject({
      kind: "ok",
      remaining: 0,
      blockedUntil: future * 1000,
    });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("rejects already-cancelled requests and discards stale outcomes even if fetch ignores the abort", async () => {
    const gate = new ExplorerRequestGate();
    const first = gate.begin();
    let resolveResponse: (response: Response) => void = () => {};
    const fetch = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveResponse = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetch);
    const pending = fetchPublicEndpoint("old-user", "profile", 1, first.signal);
    const second = gate.begin();
    expect(first.signal.aborted).toBe(true);
    expect(gate.accepts(first)).toBe(false);
    expect(gate.accepts(second)).toBe(true);
    resolveResponse(response("{}"));
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    await expect(fetchPublicEndpoint("old-user", "profile", 1, first.signal)).rejects.toMatchObject(
      { name: "AbortError" },
    );
    expect(fetch).toHaveBeenCalledTimes(1);
    gate.cancel();
    expect(gate.accepts(second)).toBe(false);
  });
});
