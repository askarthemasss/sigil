import { expect, it } from "vitest";
import {
  createPackState,
  mergePackState,
  type ExtendedStudioState,
} from "../src/store/pack-state.js";

function fixture(saved?: unknown) {
  let state: ExtendedStudioState;
  const initial = createPackState((change) => {
    state = { ...state, ...(typeof change === "function" ? change(state) : change) };
  });
  state = mergePackState(saved, initial);
  return () => state;
}

it("retains legacy selection, parameters, overrides and export format across a round trip", () => {
  const get = fixture({ user: " fixture " });
  get().addCard("repo");
  const uid = get().selectedUid!;
  get().updateParams(uid, { repo: "demo" });
  get().setOverride("text", "#abcdef");
  get().setExportFormat("html");
  get().moveCard(4, 0);
  const restored = fixture(JSON.parse(JSON.stringify(get())));
  expect(restored().user).toBe("fixture");
  expect(restored().selectedUid).toBe(uid);
  expect(restored().cards[0]?.params.repo).toBe("demo");
  expect(restored().overrides.text).toBe("#abcdef");
  expect(restored().exportFormat).toBe("html");
  const card = restored().cards[0]!;
  restored().removeCard(uid);
  expect(restored().selectedUid).toBe(restored().cards[0]?.uid);
  restored().restoreCard(card, 0);
  expect(restored().selectedUid).toBe(uid);
  expect(restored().cards[0]).toBe(card);
});

it("keeps an intentionally empty pack and falls back for invalid stored handles", () => {
  const get = fixture({ user: "../", cards: [], selectedUid: null });
  expect(get().user).toBe("torvalds");
  expect(get().cards.length).toBe(0);
  get().reset();
  expect(get().cards.length).toBe(4);
  expect(get().selectedUid).toBe(get().cards[0]?.uid);
});

it("prevents duplicate additions and duplicate restores without discarding legacy cards", () => {
  const get = fixture();
  const initial = get().cards;
  const selected = get().selectedUid;
  get().addCard("overview");
  expect(get().cards).toBe(initial);
  expect(get().selectedUid).toBe(selected);

  get().addCard("repo");
  const repo = get().cards.at(-1)!;
  get().updateParams(repo.uid, { repo: "demo" });
  const configured = get().cards.at(-1)!;
  get().addCard("repo");
  expect(get().cards.filter((card) => card.card === "repo")).toEqual([configured]);
  get().removeCard(repo.uid);
  get().restoreCard(configured, 0);
  expect(get().cards[0]).toEqual(configured);
  get().restoreCard(configured, 2);
  expect(get().cards.filter((card) => card.card === "repo")).toEqual([configured]);

  get().removeCard(configured.uid);
  get().addCard("repo");
  const replacement = get().cards.at(-1)!;
  get().restoreCard(configured, 0);
  expect(get().cards.filter((card) => card.card === "repo")).toEqual([replacement]);

  const legacy = fixture({
    cards: [configured, { uid: "legacy-repo", card: "repo", params: { repo: "other" } }],
    selectedUid: configured.uid,
  });
  expect(legacy().cards.map((card) => card.params.repo)).toEqual(["demo", "other"]);
  legacy().addCard("repo");
  expect(legacy().cards).toHaveLength(2);
});
