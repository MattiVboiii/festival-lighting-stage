import type { SongSectionKind } from "@/audio/types";
import type { Rgb } from "@/core/math";
import type {
  PhaserSpread,
  PhaserTransition,
} from "@/lighting/show/phaser";
import type { FixtureType } from "@/lighting/types";

export const SHOW_SCHEMA_VERSION = 10;

export type LightingEffectType =
  | "circle"
  | "sweep"
  | "fan"
  | "wave"
  | "chase"
  | "alternating"
  | "random"
  | "color-chase"
  | "strobe-burst"
  | "pulse"
  | "tilt-wave"
  | "blackout"
  | "blinder-hit"
  | "impact"
  | "wash"
  | "position";

export type ShowGroupRole =
  | "front-moving-heads"
  | "rear-beams"
  | "wash"
  | "led-bars"
  | "led-strips"
  | "lasers"
  | "blinders"
  | "strobes"
  | "other";

export interface ShowFixtureGroupAssignment {
  role: ShowGroupRole;
  groupId: string | null;
  groupName: string;
  fixtureIds: string[];
  fixtureTypes: FixtureType[];
}

export interface LightingEffect {
  id: string;
  name: string;
  type: LightingEffectType;
  startSeconds: number;
  durationSeconds: number;
  intensity: number;
  speed: number;
  direction: number;
  color: Rgb;
  secondaryColor: Rgb;
  phase: number;
  amplitude: number;
  fixtureIds: string[];
  groupIds: string[];
  fadeInSeconds: number;
  fadeOutSeconds: number;
  spread?: PhaserSpread;
  transition?: PhaserTransition;
  beatWidth?: number;
}

export interface ShowGenerationSettings {
  seed: number;
  intensity: number;
  movementScale: number;
  strobeAmount: number;
  colorVariance: number;
}

export interface ShowEnergyCurve {
  hopSeconds: number;
  values: number[];
}

export interface ShowSectionFeel {
  kind: SongSectionKind;
  startSeconds: number;
  endSeconds: number;
  pulseAmount: number;
  energyFollow: number;
}

export interface ShowVocalRegion {
  startSeconds: number;
  endSeconds: number;
  confidence: number;
}

export interface GeneratedLightingShow {
  schemaVersion: number;
  seed: number;
  generatedAt: string;
  durationSeconds: number;
  analysisVersion: number;
  settings: ShowGenerationSettings;
  fixtureGroups: ShowFixtureGroupAssignment[];
  effects: LightingEffect[];
  bpm?: number;
  beatTimes?: number[];
  sectionFeels?: ShowSectionFeel[];
  energy?: ShowEnergyCurve;
  lowEnergy?: ShowEnergyCurve;
  kickTimes?: number[];
  snareTimes?: number[];
  hatTimes?: number[];
  vocalRegions?: ShowVocalRegion[];
}

export const DEFAULT_SHOW_SETTINGS: ShowGenerationSettings = {
  seed: 1,
  intensity: 1,
  movementScale: 1,
  strobeAmount: 0.7,
  colorVariance: 0.12,
};
