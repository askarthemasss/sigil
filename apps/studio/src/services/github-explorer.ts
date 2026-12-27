import { GITHUB_LOGIN_RE } from "@sigil/core";

const API_ROOT = "https://api.github.com";
const DOCS_ROOT = "https://docs.github.com/en/rest";
export const EXPLORER_PAGE_SIZE = 30;

type EndpointGroup = "Identity" | "Network" | "Repositories" | "Activity" | "Public keys";
interface PublicEndpoint {
  id: string;
  group: EndpointGroup;
  label: string;
  description: string;
  suffix: string;
  paginated: boolean;
  docsPath: string;
}

export const PUBLIC_ENDPOINTS = [
  {
    id: "profile",
    group: "Identity",
    label: "Profile",
    description: "Public profile fields and counts.",
    suffix: "",
    paginated: false,
    docsPath: "/users/users#get-a-user",
  },
  {
    id: "followers",
    group: "Network",
    label: "Followers",
    description: "Accounts following this user.",
    suffix: "/followers",
    paginated: true,
    docsPath: "/users/followers#list-followers-of-a-user",
  },
  {
    id: "following",
    group: "Network",
    label: "Following",
    description: "Accounts this user follows.",
    suffix: "/following",
    paginated: true,
    docsPath: "/users/followers#list-the-people-a-user-follows",
  },
  {
    id: "organizations",
    group: "Network",
    label: "Organizations",
    description: "Public organization memberships.",
    suffix: "/orgs",
    paginated: true,
    docsPath: "/orgs/orgs#list-organizations-for-a-user",
  },
  {
    id: "repositories",
    group: "Repositories",
    label: "Owned repositories",
    description: "Public repositories owned by this user.",
    suffix: "/repos",
    paginated: true,
    docsPath: "/repos/repos#list-repositories-for-a-user",
  },
  {
    id: "starred",
    group: "Repositories",
    label: "Starred repositories",
    description: "Public repositories this user has starred.",
    suffix: "/starred",
    paginated: true,
    docsPath: "/activity/starring#list-repositories-starred-by-a-user",
  },
  {
    id: "subscriptions",
    group: "Repositories",
    label: "Watched repositories",
    description: "Public repositories this user watches.",
    suffix: "/subscriptions",
    paginated: true,
    docsPath: "/activity/watching#list-repositories-watched-by-a-user",
  },
  {
    id: "gists",
    group: "Repositories",
    label: "Public gists",
    description: "Public gist metadata returned by GitHub.",
    suffix: "/gists",
    paginated: true,
    docsPath: "/gists/gists#list-gists-for-a-user",
  },
  {
    id: "events",
    group: "Activity",
    label: "Public events",
    description: "Recent public actions; not a lifetime activity log.",
    suffix: "/events/public",
    paginated: true,
    docsPath: "/activity/events#list-public-events-for-a-user",
  },
  {
    id: "received",
    group: "Activity",
    label: "Received public events",
    description: "Recent public events received by this account.",
    suffix: "/received_events/public",
    paginated: true,
    docsPath: "/activity/events#list-public-events-received-by-a-user",
  },
  {
    id: "social",
    group: "Identity",
    label: "Social accounts",
    description: "Public social account links.",
    suffix: "/social_accounts",
    docsPath: "/users/social-accounts#list-social-accounts-for-a-user",
    paginated: true,
  },
  {
    id: "ssh",
    group: "Public keys",
    label: "SSH public keys",
    description: "Published SSH public keys, never private keys.",
    suffix: "/keys",
    docsPath: "/users/keys#list-public-keys-for-a-user",
    paginated: true,
  },
  {
    id: "gpg",
    group: "Public keys",
    label: "GPG public keys",
    description: "Published GPG public key records.",
    suffix: "/gpg_keys",
    docsPath: "/users/gpg-keys#list-gpg-keys-for-a-user",
    paginated: true,
  },
  {
    id: "signing",
    group: "Public keys",
    label: "SSH signing public keys",
    description: "Published SSH signature verification keys.",
    suffix: "/ssh_signing_keys",
    docsPath: "/users/ssh-signing-keys#list-ssh-signing-keys-for-a-user",
    paginated: true,
  },
] as const satisfies readonly PublicEndpoint[];

export type EndpointId = (typeof PUBLIC_ENDPOINTS)[number]["id"];
export const ENDPOINT_GROUPS: readonly EndpointGroup[] = [
  "Identity",
  "Network",
  "Repositories",
  "Activity",
  "Public keys",
];

export function endpointDocumentation(id: EndpointId): string {
  return DOCS_ROOT + getEndpoint(id).docsPath;
}

function getEndpoint(id: EndpointId): (typeof PUBLIC_ENDPOINTS)[number] {
  const endpoint = PUBLIC_ENDPOINTS.find((entry) => entry.id === id);
  if (!endpoint) throw new Error("Unknown public GitHub endpoint.");
  return endpoint;
}

export function normalizeExplorerLogin(input: string): string | null {
  const login = input.trim();
  return GITHUB_LOGIN_RE.test(login) ? login : null;
}

export function buildExplorerRequest(login: string, id: EndpointId, page = 1): URL {
  const normalized = normalizeExplorerLogin(login);
  if (!normalized) throw new Error("Enter a valid GitHub username.");
  const endpoint = getEndpoint(id);
  if (!Number.isSafeInteger(page) || page < 1 || (!endpoint.paginated && page !== 1)) {
    throw new Error("Invalid response page.");
  }
  const url = new URL(`/users/${encodeURIComponent(normalized)}${endpoint.suffix}`, API_ROOT);
  if (endpoint.paginated) {
    url.searchParams.set("per_page", String(EXPLORER_PAGE_SIZE));
    url.searchParams.set("page", String(page));
  }
  return url;
}

export interface ExplorerResponse {
  login: string;
  endpoint: EndpointId;
  page: number;
  path: string;
  status: number;
  body: string;
  isJson: boolean;
  itemCount: number | null;
  hasNext: boolean;
  rateLimit: number | null;
  remaining: number | null;
  resetAt: number | null;
  blockedUntil: number | null;
  kind: "ok" | "not_found" | "forbidden" | "rate_limit" | "http_error" | "invalid_response";
}

function numericHeader(headers: Headers, key: string): number | null {
  const value = headers.get(key);
  if (value === null || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

function retryAfterTime(value: string | null, now: number): number | null {
  if (!value) return null;
  const time = /^\d+$/.test(value) ? now + Number(value) * 1000 : Date.parse(value);
  return Number.isFinite(time) && time > now ? time : null;
}

/** Read the real response text without reserializing JSON (which could round large IDs). */
export async function fetchPublicEndpoint(
  login: string,
  endpoint: EndpointId,
  page: number,
  signal: AbortSignal,
): Promise<ExplorerResponse> {
  const url = buildExplorerRequest(login, endpoint, page);
  signal.throwIfAborted();
  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/vnd.github+json" },
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    cache: "no-store",
    signal,
  });
  const body = await response.text();
  signal.throwIfAborted();
  let isJson = false;
  let itemCount: number | null = null;
  let message = "";
  try {
    const parsed: unknown = JSON.parse(body);
    isJson = true;
    if (Array.isArray(parsed)) itemCount = parsed.length;
    else if (
      parsed &&
      typeof parsed === "object" &&
      "message" in parsed &&
      typeof parsed.message === "string"
    ) {
      message = parsed.message;
    }
  } catch {
    // A malformed/non-JSON body is still valuable evidence; display it as plain text.
  }
  const rateLimit = numericHeader(response.headers, "x-ratelimit-limit");
  const remaining = numericHeader(response.headers, "x-ratelimit-remaining");
  const resetSeconds = numericHeader(response.headers, "x-ratelimit-reset");
  const resetAt =
    resetSeconds !== null && Number.isSafeInteger(resetSeconds * 1000) ? resetSeconds * 1000 : null;
  const now = Date.now();
  const retryAfter = retryAfterTime(response.headers.get("retry-after"), now);
  const throttled =
    response.status === 429 ||
    (response.status === 403 &&
      (remaining === 0 || retryAfter !== null || /rate limit|abuse detection/i.test(message)));
  const blockedUntil =
    throttled || remaining === 0
      ? Math.max(retryAfter ?? 0, remaining === 0 ? (resetAt ?? 0) : 0, now + 60_000)
      : null;
  const kind: ExplorerResponse["kind"] = throttled
    ? "rate_limit"
    : response.status === 404
      ? "not_found"
      : response.status === 403 || response.status === 401
        ? "forbidden"
        : !response.ok
          ? "http_error"
          : !isJson
            ? "invalid_response"
            : "ok";

  return {
    login: normalizeExplorerLogin(login)!,
    endpoint,
    page,
    path: url.pathname + url.search,
    status: response.status,
    body,
    isJson,
    itemCount,
    // Never fetch a URL supplied by the Link header. Only read its next-page
    // affordance; future requests rebuild the allowlisted path locally.
    hasNext:
      kind === "ok" &&
      getEndpoint(endpoint).paginated &&
      /(?:^|;)\s*rel\s*=\s*"next"(?:\s*;|\s*,|\s*$)/i.test(response.headers.get("link") ?? ""),
    rateLimit,
    remaining,
    resetAt,
    blockedUntil,
    kind,
  };
}

/** A single explicit request wins; late outcomes cannot overwrite newer state. */
export class ExplorerRequestGate {
  private current: AbortController | null = null;

  begin(): AbortController {
    this.cancel();
    const controller = new AbortController();
    this.current = controller;
    return controller;
  }

  accepts(controller: AbortController): boolean {
    return this.current === controller && !controller.signal.aborted;
  }

  cancel(): void {
    this.current?.abort();
    this.current = null;
  }
}
