import { GITHUB_LOGIN_RE, type CardId } from "@sigil/core";
import type { ExportFormat, PackCard, StudioState } from "../types.js";

function makeUid(card: CardId): string {
  return `${card}-${Math.random().toString(36).slice(2, 8)}`;
}

const DEFAULT_CARDS: PackCard[] = [
  { uid: "card-overview-default", card: "overview", params: {} },
  { uid: "card-streak-default", card: "streak", params: {} },
  { uid: "card-languages-default", card: "languages", params: {} },
  { uid: "card-heatmap-default", card: "heatmap", params: {} },
];

export interface ExtendedStudioState extends StudioState {
  setSelectedUid(uid: string | null): void;
  setExportFormat(format: ExportFormat): void;
  restoreCard(card: PackCard, index: number): void;
  reset(): void;
}

type Patch = Partial<ExtendedStudioState>;
type UpdatePack = (change: Patch | ((state: ExtendedStudioState) => Patch)) => void;

export function createPackState(set: UpdatePack): ExtendedStudioState {
  return {
    user: "torvalds",
    theme: "obsidian",
    overrides: {},
    cards: DEFAULT_CARDS,
    selectedUid: DEFAULT_CARDS[0]!.uid,
    exportFormat: "markdown",

    setUser: (user) => {
      const handle = user.trim();
      if (GITHUB_LOGIN_RE.test(handle)) set({ user: handle });
    },
    setTheme: (theme) => set({ theme }),
    setOverride: (k, hex) =>
      set((s) => {
        const next = { ...s.overrides };
        if (hex === null) {
          delete next[k];
        } else {
          next[k] = hex;
        }
        return { overrides: next };
      }),

    addCard: (card) =>
      set((s) => {
        if (s.cards.some((entry) => entry.card === card)) return {};
        const newCard: PackCard = {
          uid: makeUid(card),
          card,
          params: {},
        };
        return {
          cards: [...s.cards, newCard],
          selectedUid: newCard.uid,
        };
      }),

    removeCard: (uid) =>
      set((s) => {
        const nextCards = s.cards.filter((c) => c.uid !== uid);
        const nextSelected = s.selectedUid === uid ? (nextCards[0]?.uid ?? null) : s.selectedUid;
        return {
          cards: nextCards,
          selectedUid: nextSelected,
        };
      }),

    moveCard: (from, to) =>
      set((s) => {
        if (from < 0 || from >= s.cards.length || to < 0 || to >= s.cards.length) return s;
        const nextCards = [...s.cards];
        const [moved] = nextCards.splice(from, 1);
        if (moved) {
          nextCards.splice(to, 0, moved);
        }
        return { cards: nextCards };
      }),

    updateParams: (uid, p) =>
      set((s) => ({
        cards: s.cards.map((c) =>
          c.uid === uid
            ? {
                ...c,
                params: Object.fromEntries(
                  Object.entries({ ...c.params, ...p }).filter(([, value]) => value !== ""),
                ),
              }
            : c,
        ),
      })),

    setSelectedUid: (selectedUid) => set({ selectedUid }),
    setExportFormat: (exportFormat) => set({ exportFormat }),
    restoreCard: (card, index) =>
      set((s) => {
        if (s.cards.some((entry) => entry.uid === card.uid || entry.card === card.card)) return {};
        const nextCards = [...s.cards];
        nextCards.splice(Math.max(0, Math.min(index, nextCards.length)), 0, card);
        return { cards: nextCards, selectedUid: card.uid };
      }),
    reset: () =>
      set({
        user: "torvalds",
        theme: "obsidian",
        overrides: {},
        cards: DEFAULT_CARDS,
        selectedUid: DEFAULT_CARDS[0]!.uid,
        exportFormat: "markdown",
      }),
  };
}

export const PACK_STORAGE_KEY = "sigil-studio-state";

export function mergePackState(
  persisted: unknown,
  current: ExtendedStudioState,
): ExtendedStudioState {
  const saved = persisted as Partial<ExtendedStudioState> | undefined;
  const user =
    typeof saved?.user === "string" && GITHUB_LOGIN_RE.test(saved.user.trim())
      ? saved.user.trim()
      : current.user;
  return { ...current, ...saved, user };
}
