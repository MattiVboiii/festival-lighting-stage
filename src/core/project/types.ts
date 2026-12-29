import type { AudioAnalysis, AudioAsset } from "@/audio/types";
import type { Vec3 } from "@/core/math";
import type { GeneratedLightingShow } from "@/lighting/show/types";
import type { Fixture, FixtureGroup, FixtureProfile } from "@/lighting/types";
import type { Stage } from "@/stage/types";

export const PROJECT_SCHEMA_VERSION = 10;
export const PROJECT_FORMAT = "fls-project";
export const LEGACY_PROJECT_SCHEMA_VERSION = 1;
export const HUNG_FIXTURE_SCHEMA_VERSION = 2;
export const PREVIOUS_PROJECT_SCHEMA_VERSION = 3;
export const WAREHOUSE_LIGHTING_SCHEMA_VERSION = 4;
export const ROOF_STRIP_SCHEMA_VERSION = 5;
export const TEMPLATE_RIG_SCHEMA_VERSION = 6;
export const CROWD_RIG_SCHEMA_VERSION = 7;
export const FIXTURE_LAYOUT_SCHEMA_VERSION = 8;
export const SCALE_RIG_SCHEMA_VERSION = 9;

export interface LightingCue {
  id: string;
  name: string;
  timeSeconds: number;
}

export interface LightingShow {
  id: string;
  name: string;
  cues: LightingCue[];
  generated: GeneratedLightingShow | null;
}

export interface LightingProject {
  schemaVersion: number;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  stage: Stage;
  fixtures: Fixture[];
  groups: FixtureGroup[];
  profiles: FixtureProfile[];
  show: LightingShow;
  audio: AudioAsset | null;
  analysis: AudioAnalysis | null;
}

export interface SerializedProject {
  format: typeof PROJECT_FORMAT;
  schemaVersion: number;
  project: LightingProject;
}

export interface ProjectSummary {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  fixtureCount: number;
}

export interface TransformPatch {
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
}
