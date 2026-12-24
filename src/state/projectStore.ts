import { create } from "zustand";
import type { LightingProject } from "@/core/project/types";

const HISTORY_LIMIT = 60;

export interface ProjectState {
  project: LightingProject | null;
  loadError: string | null;
  past: LightingProject[];
  future: LightingProject[];
  setProject: (project: LightingProject | null) => void;
  setLoadError: (error: string | null) => void;
  apply: (
    updater: (project: LightingProject) => LightingProject,
    options?: { recordHistory?: boolean },
  ) => void;
  beginGesture: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  project: null,
  loadError: null,
  past: [],
  future: [],

  setProject: (project) => {
    set({
      project,
      loadError: null,
      past: [],
      future: [],
    });
  },

  setLoadError: (error) => set({ loadError: error, project: null }),

  apply: (updater, options) => {
    const current = get().project;
    if (!current) {
      return;
    }

    const next = updater(current);
    if (next === current) {
      return;
    }

    const recordHistory = options?.recordHistory ?? true;
    set((state) => ({
      project: next,
      past: recordHistory
        ? [...state.past, current].slice(-HISTORY_LIMIT)
        : state.past,
      future: recordHistory ? [] : state.future,
    }));
  },

  beginGesture: () => {
    const current = get().project;
    if (!current) {
      return;
    }

    set((state) => ({
      past: [...state.past, current].slice(-HISTORY_LIMIT),
      future: [],
    }));
  },

  undo: () => {
    const { past, project, future } = get();
    const previous = past.at(-1);
    if (!previous || !project) {
      return;
    }

    set({
      project: previous,
      past: past.slice(0, -1),
      future: [project, ...future].slice(0, HISTORY_LIMIT),
    });
  },

  redo: () => {
    const { past, project, future } = get();
    const next = future[0];
    if (!next || !project) {
      return;
    }

    set({
      project: next,
      past: [...past, project].slice(-HISTORY_LIMIT),
      future: future.slice(1),
    });
  },

  canUndo: () => get().past.length > 0,
  canRedo: () => get().future.length > 0,
}));
