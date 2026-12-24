import { create } from "zustand";
import type { FixtureState } from "@/lighting/types";

export type PlaybackStatus = "empty" | "ready" | "playing" | "paused";

const liveFixtureStates: { current: Record<string, FixtureState> } = { current: {} };

export interface PlaybackState {
  status: PlaybackStatus;
  currentTime: number;
  duration: number;
  volume: number;
  showPreviewEnabled: boolean;
  setStatus: (status: PlaybackStatus) => void;
  setCurrentTime: (time: number) => void;
  setDuration: (duration: number) => void;
  setVolume: (volume: number) => void;
  setShowPreviewEnabled: (enabled: boolean) => void;
  reset: () => void;
}

export const usePlaybackStore = create<PlaybackState>((set) => ({
  status: "empty",
  currentTime: 0,
  duration: 0,
  volume: 0.85,
  showPreviewEnabled: false,
  setStatus: (status) => set({ status }),
  setCurrentTime: (currentTime) => set({ currentTime }),
  setDuration: (duration) => set({ duration }),
  setVolume: (volume) => set({ volume }),
  setShowPreviewEnabled: (showPreviewEnabled) => set({ showPreviewEnabled }),
  reset: () => {
    liveFixtureStates.current = {};
    set({
      status: "empty",
      currentTime: 0,
      duration: 0,
      showPreviewEnabled: false,
    });
  },
}));

export function setLiveFixtureStates(states: Record<string, FixtureState>): void {
  liveFixtureStates.current = states;
}

export function getLiveFixtureState(fixtureId: string): FixtureState | null {
  if (!usePlaybackStore.getState().showPreviewEnabled) {
    return null;
  }
  return liveFixtureStates.current[fixtureId] ?? null;
}
