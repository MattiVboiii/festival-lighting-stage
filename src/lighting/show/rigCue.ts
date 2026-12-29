import type { SongSection } from "@/audio/types";
import type { Rgb } from "@/core/math";
import type { PhaserSpread, PhaserTransition } from "@/lighting/show/phaser";
import type { PhraseFeel } from "@/lighting/show/phraseFeel";
import type { PositionLook } from "@/lighting/show/positions";
import type { LightingEffect } from "@/lighting/show/types";

export type PhraseMove =
  | "sweep"
  | "circle"
  | "wave"
  | "tilt-wave"
  | "alternating"
  | "chase";

export type PhraseAction = "hold" | PhraseMove;

export type BarPattern = "wash" | "chase" | "color-chase" | "alternating";

export type FixtureSlice = "all" | "odd" | "even" | "left" | "right";

export type PhraseScene =
  | "sparse"
  | "vocal"
  | "break"
  | "groove"
  | "build"
  | "drop";

export type ShowStyle = "wide" | "tight" | "sides" | "hypnotic" | "punch";

export type ColorRole = "primary" | "accent" | "wash" | "white" | "amber";

export interface PhraseCast {
  beams: boolean;
  spots: boolean;
  washes: boolean;
  lasers: boolean;
  bars: boolean;
}

export interface LayerCue {
  on: boolean;
  slice: FixtureSlice;
  look: PositionLook;
  action: PhraseAction;
  intensity: number;
  colorRole: ColorRole;
}

export interface PhraseCue {
  name: string;
  scene: PhraseScene;
  style: ShowStyle;
  cast: PhraseCast;
  beamSlice: FixtureSlice;
  spotSlice: FixtureSlice;
  washSlice: FixtureSlice;
  beamLook: PositionLook;
  spotLook: PositionLook;
  washLook: PositionLook;
  laserLook: PositionLook;
  beamAction: PhraseAction;
  spotAction: PhraseAction;
  washAction: PhraseAction;
  laserAction: PhraseAction;
  barPattern: BarPattern;
  amplitude: number;
  moveBeats: number;
  barBeats: number;
  intensity: number;
  beamIntensity: number;
  spotIntensity: number;
  washIntensity: number;
  laserIntensity: number;
  barIntensity: number;
  strobeHz: number;
  spread: PhaserSpread;
  transition: PhaserTransition;
  colors: { color: Rgb; secondary: Rgb; wash: Rgb; accent: Rgb };
}

export interface LookWindow {
  startSeconds: number;
  endSeconds: number;
  cue: PhraseCue;
}

export interface ProgrammedLooks {
  effects: LightingEffect[];
  windows: LookWindow[];
}

export function layer(
  partial: Partial<LayerCue> & Pick<LayerCue, "look">,
): LayerCue {
  return {
    on: partial.on ?? true,
    slice: partial.slice ?? "all",
    look: partial.look,
    action: partial.action ?? "hold",
    intensity: partial.intensity ?? 1,
    colorRole: partial.colorRole ?? "primary",
  };
}

export function offLayer(look: PositionLook = "aerial"): LayerCue {
  return layer({ on: false, look, intensity: 0 });
}

export function cueAtTime(
  windows: readonly LookWindow[],
  timeSeconds: number,
): PhraseCue | null {
  return (
    windows.find(
      (window) =>
        timeSeconds >= window.startSeconds && timeSeconds < window.endSeconds,
    )?.cue ??
    windows.at(-1)?.cue ??
    null
  );
}

export function sceneForKind(
  kind: SongSection["kind"],
  feel: PhraseFeel,
): PhraseScene {
  if (kind === "drop" || kind === "fake-drop") {
    return "drop";
  }
  if (kind === "build-up") {
    return "build";
  }
  if (feel.vocal > 0.32) {
    return "vocal";
  }
  if (kind === "intro" || kind === "outro" || feel.energy < 0.26) {
    return "sparse";
  }
  if (kind === "break" || kind === "melodic") {
    return "break";
  }
  return "groove";
}
