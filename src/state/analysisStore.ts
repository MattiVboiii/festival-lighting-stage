import { create } from "zustand";

export type AnalysisStatus = "idle" | "decoding" | "analyzing" | "ready" | "error";

export interface AnalysisUiState {
  status: AnalysisStatus;
  progress: number;
  message: string;
  error: string | null;
  selectedSectionId: string | null;
  timelineZoom: number;
  timelineScroll: number;
  setStatus: (status: AnalysisStatus, message?: string) => void;
  setProgress: (progress: number, message: string) => void;
  setError: (error: string | null) => void;
  setSelectedSectionId: (id: string | null) => void;
  setTimelineZoom: (zoom: number) => void;
  setTimelineScroll: (scroll: number) => void;
  reset: () => void;
}

export const useAnalysisStore = create<AnalysisUiState>((set) => ({
  status: "idle",
  progress: 0,
  message: "",
  error: null,
  selectedSectionId: null,
  timelineZoom: 1,
  timelineScroll: 0,
  setStatus: (status, message = "") => set({ status, message, error: status === "error" ? message : null }),
  setProgress: (progress, message) => set({ progress, message, status: "analyzing" }),
  setError: (error) => set({ error, status: error ? "error" : "idle" }),
  setSelectedSectionId: (selectedSectionId) => set({ selectedSectionId }),
  setTimelineZoom: (timelineZoom) => set({ timelineZoom: Math.max(1, Math.min(24, timelineZoom)) }),
  setTimelineScroll: (timelineScroll) => set({ timelineScroll: Math.max(0, Math.min(1, timelineScroll)) }),
  reset: () =>
    set({
      status: "idle",
      progress: 0,
      message: "",
      error: null,
      selectedSectionId: null,
      timelineZoom: 1,
      timelineScroll: 0,
    }),
}));
