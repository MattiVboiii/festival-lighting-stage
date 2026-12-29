import type { SongSectionKind } from "@/audio/types";
import type { Rgb } from "@/core/math";
import type { PhaserSpread, PhaserTransition } from "@/lighting/show/phaser";
import type { PositionLook } from "@/lighting/show/positions";
import type { FixtureType } from "@/lighting/types";

export const SHOW_SCHEMA_VERSION = 16;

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
  | "position"
  | "trajectory";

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

export type TrajectoryKind =
  | "hold"
  | "bezier"
  | "spline"
  | "orbit"
  | "oscillate"
  | "spatial";

export type SpatialMotionMode =
  | "symmetry"
  | "mirror"
  | "oppose"
  | "converge"
  | "diverge"
  | "layered"
  | "sequential";

export type TrajectoryEase = "linear" | "sine" | "ease-in-out" | "hold";

export interface AimPoint {
  pan: number;
  tilt: number;
}

export interface MotionTrajectory {
  kind: TrajectoryKind;
  spatialMode: SpatialMotionMode;
  look: PositionLook;
  targetLook: PositionLook;
  amplitude: number;
  cycles: number;
  holdRatio: number;
  ease: TrajectoryEase;
  panOffset: number;
  tiltOffset: number;
  phaseOffset: number;
  seed: number;
  bezier?: [AimPoint, AimPoint, AimPoint, AimPoint];
  spline?: AimPoint[];
}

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
  trajectory?: MotionTrajectory;
  priority?: number;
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

export type PhraseEnergyShape =
  | "building"
  | "decaying"
  | "impact"
  | "steady"
  | "sparse";

export type GroupChoreoRole =
  | "primary-movement"
  | "secondary-movement"
  | "atmosphere"
  | "rhythm-accent"
  | "main-impact"
  | "background"
  | "inactive";

export interface ShowPhraseFeatures {
  energy: number;
  low: number;
  flux: number;
  vocal: number;
  kickRate: number;
  hatRate: number;
  snareRate: number;
  density: number;
  energySlope: number;
  energyVariance: number;
  lowChange: number;
  rhythmicDensity: number;
  transientDensity: number;
  peak: number;
  novelty: number;
  shape: PhraseEnergyShape;
}

export interface ShowPhraseAccentRecord {
  timeSeconds: number;
  kind: string;
  reason: string;
}

export interface ShowPhraseRecord {
  startSeconds: number;
  endSeconds: number;
  sectionKind: SongSectionKind;
  phraseIndex: number;
  motifId: string;
  motifAppearance: number;
  features: ShowPhraseFeatures;
  groups: Array<{ role: ShowGroupRole; assignment: GroupChoreoRole }>;
  movement: string;
  colors: { color: Rgb; secondary: Rgb; wash: Rgb; accent: Rgb };
  accents: ShowPhraseAccentRecord[];
  reasons: string[];
  similarityToPrevious: number;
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
  songFingerprint?: string;
  phrases?: ShowPhraseRecord[];
}

export const DEFAULT_SHOW_SETTINGS: ShowGenerationSettings = {
  seed: 1,
  intensity: 1,
  movementScale: 1,
  strobeAmount: 0.7,
  colorVariance: 0.12,
};
