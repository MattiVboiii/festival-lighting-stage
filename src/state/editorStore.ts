import { create } from "zustand";

export type TransformMode = "translate" | "rotate";
export type SaveStatus = "idle" | "saving" | "saved" | "error";

export interface EditorUiState {
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  bottomPanelOpen: boolean;
  settingsOpen: boolean;
  helpOpen: boolean;
  transformMode: TransformMode;
  snapEnabled: boolean;
  saveStatus: SaveStatus;
  saveError: string | null;
  hierarchyQuery: string;
  expandedSections: Record<string, boolean>;
  toggleLeftSidebar: () => void;
  toggleRightSidebar: () => void;
  toggleBottomPanel: () => void;
  setSettingsOpen: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;
  setTransformMode: (mode: TransformMode) => void;
  setSnapEnabled: (enabled: boolean) => void;
  setSaveStatus: (status: SaveStatus, error?: string | null) => void;
  setHierarchyQuery: (query: string) => void;
  toggleSection: (sectionId: string) => void;
}

export const useEditorStore = create<EditorUiState>((set) => ({
  leftSidebarOpen: true,
  rightSidebarOpen: true,
  bottomPanelOpen: true,
  settingsOpen: false,
  helpOpen: false,
  transformMode: "translate",
  snapEnabled: false,
  saveStatus: "idle",
  saveError: null,
  hierarchyQuery: "",
  expandedSections: {
    stage: true,
    groups: true,
    fixtures: true,
  },

  toggleLeftSidebar: () => set((state) => ({ leftSidebarOpen: !state.leftSidebarOpen })),
  toggleRightSidebar: () => set((state) => ({ rightSidebarOpen: !state.rightSidebarOpen })),
  toggleBottomPanel: () => set((state) => ({ bottomPanelOpen: !state.bottomPanelOpen })),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  setHelpOpen: (open) => set({ helpOpen: open }),
  setTransformMode: (mode) => set({ transformMode: mode }),
  setSnapEnabled: (enabled) => set({ snapEnabled: enabled }),
  setSaveStatus: (status, error = null) => set({ saveStatus: status, saveError: error }),
  setHierarchyQuery: (query) => set({ hierarchyQuery: query }),
  toggleSection: (sectionId) =>
    set((state) => ({
      expandedSections: {
        ...state.expandedSections,
        [sectionId]: !state.expandedSections[sectionId],
      },
    })),
}));
