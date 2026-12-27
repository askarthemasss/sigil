import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GithubSnapshot } from "@sigil/core";
import { clearMemorySnapshotCache, createEdgeSnapshotCache } from "../src/pipeline/edge-cache.js";

const snapshot = (login: string) => ({ login }) as unknown as GithubSnapshot;

describe("layered snapshot cache", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    clearMemorySnapshotCache();
  });
  afterEach(() => {
    vi.useRealTimers();
    clearMemorySnapshotCache();
  });

  it("does not replace a newer local write with an older edge copy when edge put fails", async () => {
    const oldTime = Date.now() - 1000;
    const old = { snapshot: snapshot("old"), fetchedAt: oldTime };
    const fresh = snapshot("fresh");
    const edge = {
      match: vi.fn(async () => Response.json(old)),
      put: vi.fn(async () => { throw new Error("edge unavailable"); }),
    } as unknown as Cache;

    const cache = createEdgeSnapshotCache(edge);
    await cache.put("fixture", fresh);
    expect((await cache.get("fixture"))?.snapshot).toEqual(fresh);
  });

  it.each([NaN, Date.now() - 8 * 24 * 60 * 60 * 1000])(
    "ignores an invalid or expired edge timestamp: %s",
    async (fetchedAt) => {
      const edge = {
        match: vi.fn(async () => Response.json({ snapshot: snapshot("old"), fetchedAt })),
      } as unknown as Cache;
      expect(await createEdgeSnapshotCache(edge).get("fixture")).toBeNull();
    },
  );

  it("accepts an edge copy newer than the local copy", async () => {
    const fresh = snapshot("fresh");
    const edge = {
      match: vi.fn(async () => Response.json({ snapshot: fresh, fetchedAt: Date.now() })),
      put: vi.fn(async () => undefined),
    } as unknown as Cache;
    const cache = createEdgeSnapshotCache(edge);
    await cache.put("fixture", snapshot("old"));
    vi.advanceTimersByTime(1000);
    expect((await cache.get("fixture"))?.snapshot).toEqual(fresh);
  });
});
