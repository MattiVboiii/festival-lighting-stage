import type { Rgb } from "@/core/math";
import type { FixtureType } from "@/lighting/types";

export const SHOW_SCHEMA_VERSION = 1;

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
  | "wash";

export type ShowGroupRole =
  | "front-moving-heads"
  | "rear-beams"
  | "wash"
  | "led-bars"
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
  fixtureIds: string[];
  groupIds: string[];
  fadeInSeconds: number;
  fadeOutSeconds: number;
}

export interface ShowGenerationSettings {
  seed: number;
  intensity: number;
  movementScale: number;
  strobeAmount: number;
  colorVariance: number;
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
}

export const DEFAULT_SHOW_SETTINGS: ShowGenerationSettings = {
  seed: 1,
  intensity: 1,
  movementScale: 1,
  strobeAmount: 0.7,
  colorVariance: 0.65,
};
