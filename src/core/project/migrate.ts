import {
  LEGACY_PROJECT_SCHEMA_VERSION,
  PROJECT_SCHEMA_VERSION,
} from "@/core/project/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function migrateProjectData(value: unknown): unknown {
  if (!isRecord(value)) {
    return value;
  }

  if (value.schemaVersion === PROJECT_SCHEMA_VERSION) {
    return value;
  }

  if (value.schemaVersion !== LEGACY_PROJECT_SCHEMA_VERSION) {
    return value;
  }

  const show = isRecord(value.show)
    ? {
        ...value.show,
        generated: value.show.generated ?? null,
      }
    : value.show;

  return {
    ...value,
    schemaVersion: PROJECT_SCHEMA_VERSION,
    show,
    audio: value.audio ?? null,
    analysis: value.analysis ?? null,
  };
}
