import { vec3, type Vec3 } from "@/core/math";
import { create } from "zustand";

export type CameraPreset = "perspective" | "front" | "side" | "top" | "fit";

export interface ViewportState {
  showGrid: boolean;
  showBeams: boolean;
  showHaze: boolean;
  showAxes: boolean;
  cameraCommand: { preset: CameraPreset; nonce: number } | null;
  orbitEnabled: boolean;
  defaultTarget: Vec3;
  setShowGrid: (show: boolean) => void;
  setShowBeams: (show: boolean) => void;
  setShowHaze: (show: boolean) => void;
  setShowAxes: (show: boolean) => void;
  requestCameraPreset: (preset: CameraPreset) => void;
  setOrbitEnabled: (enabled: boolean) => void;
}

export const AUDIENCE_CAMERA_POSITION = vec3(0, 11.5, -42);
export const AUDIENCE_CAMERA_TARGET = vec3(0, 7.2, 0);

export const useViewportStore = create<ViewportState>((set) => ({
  showGrid: true,
  showBeams: true,
  showHaze: true,
  showAxes: true,
  cameraCommand: null,
  orbitEnabled: true,
  defaultTarget: AUDIENCE_CAMERA_TARGET,
  setShowGrid: (show) => set({ showGrid: show }),
  setShowBeams: (show) => set({ showBeams: show }),
  setShowHaze: (show) => set({ showHaze: show }),
  setShowAxes: (show) => set({ showAxes: show }),
  requestCameraPreset: (preset) =>
    set((state) => ({
      cameraCommand: {
        preset,
        nonce: (state.cameraCommand?.nonce ?? 0) + 1,
      },
    })),
  setOrbitEnabled: (enabled) => set({ orbitEnabled: enabled }),
}));
