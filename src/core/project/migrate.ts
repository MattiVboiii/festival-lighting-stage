import {
  HUNG_FIXTURE_SCHEMA_VERSION,
  LEGACY_PROJECT_SCHEMA_VERSION,
  PREVIOUS_PROJECT_SCHEMA_VERSION,
  PROJECT_SCHEMA_VERSION,
} from "@/core/project/types";
import { templatePlacementByName } from "@/lighting/inventory";
import { applyEdmMainstageRig } from "@/stage/edmMainstage";
import type { Stage } from "@/stage/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function remountTemplateFixtures(fixtures: unknown): unknown {
  if (!Array.isArray(fixtures)) {
    return fixtures;
  }

  const placements = templatePlacementByName();
  return fixtures.map((fixture) => {
    if (!isRecord(fixture) || typeof fixture.name !== "string") {
      return fixture;
    }

    const placement = placements.get(fixture.name);
    if (!placement || fixture.type !== placement.type) {
      return fixture;
    }

    return {
      ...fixture,
      position: { ...placement.position },
      rotation: { ...placement.rotation },
    };
  });
}

function migrateLegacyProject(
  value: Record<string, unknown>,
): Record<string, unknown> {
  const show = isRecord(value.show)
    ? {
        ...value.show,
        generated: value.show.generated ?? null,
      }
    : value.show;

  return {
    ...value,
    schemaVersion: HUNG_FIXTURE_SCHEMA_VERSION,
    show,
    audio: value.audio ?? null,
    analysis: value.analysis ?? null,
  };
}

function migrateHungFixtures(
  value: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...value,
    schemaVersion: PREVIOUS_PROJECT_SCHEMA_VERSION,
    fixtures: remountTemplateFixtures(value.fixtures),
  };
}

function migrateSupportedRig(
  value: Record<string, unknown>,
): Record<string, unknown> {
  const stage =
    isRecord(value.stage) &&
    typeof value.stage.templateId === "string" &&
    Array.isArray(value.stage.objects)
      ? applyEdmMainstageRig(value.stage as unknown as Stage)
      : value.stage;
  return {
    ...value,
    schemaVersion: PROJECT_SCHEMA_VERSION,
    stage,
    fixtures: remountTemplateFixtures(value.fixtures),
  };
}

export function migrateProjectData(value: unknown): unknown {
  if (!isRecord(value)) {
    return value;
  }

  let current = value;

  if (current.schemaVersion === LEGACY_PROJECT_SCHEMA_VERSION) {
    current = migrateLegacyProject(current);
  }

  if (current.schemaVersion === HUNG_FIXTURE_SCHEMA_VERSION) {
    current = migrateHungFixtures(current);
  }

  if (current.schemaVersion === PREVIOUS_PROJECT_SCHEMA_VERSION) {
    current = migrateSupportedRig(current);
  }

  return current;
}
