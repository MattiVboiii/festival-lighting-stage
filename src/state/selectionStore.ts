import { create } from "zustand";

export type SelectableKind = "fixture" | "stage-object" | "group";

export interface SelectionState {
  kind: SelectableKind | null;
  ids: string[];
  primaryId: string | null;
  selectFixture: (id: string, additive?: boolean) => void;
  selectFixtures: (ids: string[]) => void;
  selectStageObject: (id: string) => void;
  selectGroup: (groupId: string, fixtureIds: string[]) => void;
  clear: () => void;
}

export const useSelectionStore = create<SelectionState>((set, get) => ({
  kind: null,
  ids: [],
  primaryId: null,

  selectFixture: (id, additive = false) => {
    if (!additive) {
      set({ kind: "fixture", ids: [id], primaryId: id });
      return;
    }

    const current = get();
    if (current.kind !== "fixture") {
      set({ kind: "fixture", ids: [id], primaryId: id });
      return;
    }

    if (current.ids.includes(id)) {
      const ids = current.ids.filter((entry) => entry !== id);
      set({
        kind: ids.length > 0 ? "fixture" : null,
        ids,
        primaryId: ids.at(-1) ?? null,
      });
      return;
    }

    set({ kind: "fixture", ids: [...current.ids, id], primaryId: id });
  },

  selectFixtures: (ids) => {
    set({
      kind: ids.length > 0 ? "fixture" : null,
      ids,
      primaryId: ids.at(-1) ?? null,
    });
  },

  selectStageObject: (id) => {
    set({ kind: "stage-object", ids: [id], primaryId: id });
  },

  selectGroup: (groupId, fixtureIds) => {
    set({
      kind: "group",
      ids: fixtureIds,
      primaryId: groupId,
    });
  },

  clear: () => {
    set({ kind: null, ids: [], primaryId: null });
  },
}));

export function isFixtureSelected(ids: readonly string[], fixtureId: string): boolean {
  return ids.includes(fixtureId);
}
