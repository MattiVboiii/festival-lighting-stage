import { isRgb, isVec3 } from "@/core/math";
import {
  PROJECT_SCHEMA_VERSION,
  type LightingProject,
} from "@/core/project/types";
import type { Fixture, FixtureGroup, FixtureProfile, FixtureState } from "@/lighting/types";
import type { Stage, StageObject } from "@/stage/types";

const FIXTURE_TYPES = new Set([
  "moving-head-beam",
  "moving-head-spot",
  "moving-head-wash",
  "led-bar",
  "led-strip",
  "laser",
  "blinder",
  "strobe",
]);

const STAGE_KINDS = new Set([
  "deck",
  "led-wall",
  "side-screen",
  "dj-platform",
  "tower",
  "truss",
  "ground-element",
  "pa-wing",
  "floor",
  "wall",
  "ceiling",
  "pillar",
  "prop",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isFixtureState(value: unknown): value is FixtureState {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.pan === "number" &&
    typeof value.tilt === "number" &&
    typeof value.dimmer === "number" &&
    isRgb(value.color) &&
    typeof value.zoom === "number" &&
    typeof value.focus === "number" &&
    typeof value.strobe === "number" &&
    typeof value.gobo === "number"
  );
}

function isFixture(value: unknown): value is Fixture {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isNonEmptyString(value.id) &&
    typeof value.name === "string" &&
    typeof value.type === "string" &&
    FIXTURE_TYPES.has(value.type) &&
    isNonEmptyString(value.profileId) &&
    isVec3(value.position) &&
    isVec3(value.rotation) &&
    (value.groupId === null || typeof value.groupId === "string") &&
    isFixtureState(value.state)
  );
}

function isGroup(value: unknown): value is FixtureGroup {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isNonEmptyString(value.id) &&
    typeof value.name === "string" &&
    typeof value.visible === "boolean" &&
    typeof value.color === "string"
  );
}

function isProfile(value: unknown): value is FixtureProfile {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isNonEmptyString(value.id) &&
    typeof value.type === "string" &&
    FIXTURE_TYPES.has(value.type) &&
    typeof value.name === "string" &&
    typeof value.hasPanTilt === "boolean" &&
    isRgb(value.defaultColor)
  );
}

function isStageObject(value: unknown): value is StageObject {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isNonEmptyString(value.id) &&
    typeof value.name === "string" &&
    typeof value.kind === "string" &&
    STAGE_KINDS.has(value.kind) &&
    isVec3(value.position) &&
    isVec3(value.rotation) &&
    isVec3(value.scale) &&
    isVec3(value.size) &&
    typeof value.visible === "boolean"
  );
}

function isStage(value: unknown): value is Stage {
  if (!isRecord(value) || !Array.isArray(value.objects)) {
    return false;
  }

  return (
    isNonEmptyString(value.id) &&
    typeof value.name === "string" &&
    typeof value.templateId === "string" &&
    value.objects.every(isStageObject)
  );
}

export type ValidationResult =
  | { ok: true; project: LightingProject }
  | { ok: false; error: string };

export function validateLightingProject(value: unknown): ValidationResult {
  if (!isRecord(value)) {
    return { ok: false, error: "Project data is not an object." };
  }

  if (value.schemaVersion !== PROJECT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported project schema version: ${String(value.schemaVersion)}.`,
    };
  }

  if (
    !isNonEmptyString(value.id) ||
    typeof value.name !== "string" ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string"
  ) {
    return { ok: false, error: "Project metadata is incomplete or invalid." };
  }

  if (!isStage(value.stage)) {
    return { ok: false, error: "Stage data is invalid." };
  }

  if (!Array.isArray(value.fixtures) || !value.fixtures.every(isFixture)) {
    return { ok: false, error: "Fixture data is invalid." };
  }

  if (!Array.isArray(value.groups) || !value.groups.every(isGroup)) {
    return { ok: false, error: "Fixture group data is invalid." };
  }

  if (!Array.isArray(value.profiles) || !value.profiles.every(isProfile)) {
    return { ok: false, error: "Fixture profile data is invalid." };
  }

  if (!isRecord(value.show) || !isNonEmptyString(value.show.id) || !Array.isArray(value.show.cues)) {
    return { ok: false, error: "Show data is invalid." };
  }

  if (value.show.generated !== null && value.show.generated !== undefined) {
    if (!isRecord(value.show.generated) || !Array.isArray(value.show.generated.effects)) {
      return { ok: false, error: "Generated show data is invalid." };
    }
  }

  if (value.audio !== null && value.audio !== undefined) {
    if (
      !isRecord(value.audio) ||
      !isNonEmptyString(value.audio.id) ||
      typeof value.audio.fileName !== "string" ||
      typeof value.audio.durationSeconds !== "number"
    ) {
      return { ok: false, error: "Audio asset metadata is invalid." };
    }
  }

  if (value.analysis !== null && value.analysis !== undefined) {
    if (
      !isRecord(value.analysis) ||
      typeof value.analysis.bpm !== "number" ||
      !Array.isArray(value.analysis.beats) ||
      !Array.isArray(value.analysis.sections)
    ) {
      return { ok: false, error: "Audio analysis data is invalid." };
    }
  }

  return { ok: true, project: value as unknown as LightingProject };
}
