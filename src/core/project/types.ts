import type { Vec3 } from "@/core/math";
import type { Fixture, FixtureGroup, FixtureProfile } from "@/lighting/types";
import type { Stage } from "@/stage/types";

export const PROJECT_SCHEMA_VERSION = 1;
export const PROJECT_FORMAT = "fls-project";

export interface LightingCue {
  id: string;
  name: string;
  timeSeconds: number;
}

export interface LightingShow {
  id: string;
  name: string;
  cues: LightingCue[];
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
