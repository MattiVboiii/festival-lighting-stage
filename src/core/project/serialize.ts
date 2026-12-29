import { migrateProjectData } from "@/core/project/migrate";
import { generateProjectShow } from "@/core/project/showMutations";
import {
  CROWD_RIG_SCHEMA_VERSION,
  FIXTURE_LAYOUT_SCHEMA_VERSION,
  HUNG_FIXTURE_SCHEMA_VERSION,
  LEGACY_PROJECT_SCHEMA_VERSION,
  PREVIOUS_PROJECT_SCHEMA_VERSION,
  PROJECT_FORMAT,
  PROJECT_SCHEMA_VERSION,
  ROOF_STRIP_SCHEMA_VERSION,
  SCALE_RIG_SCHEMA_VERSION,
  TEMPLATE_RIG_SCHEMA_VERSION,
  WAREHOUSE_LIGHTING_SCHEMA_VERSION,
  type LightingProject,
  type ProjectSummary,
  type SerializedProject,
} from "@/core/project/types";
import {
  validateLightingProject,
  type ValidationResult,
} from "@/core/project/validate";
import { SHOW_SCHEMA_VERSION } from "@/lighting/show/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function serializeProject(project: LightingProject): SerializedProject {
  return {
    format: PROJECT_FORMAT,
    schemaVersion: PROJECT_SCHEMA_VERSION,
    project: structuredClone(project),
  };
}

export function serializeProjectJson(project: LightingProject): string {
  return JSON.stringify(serializeProject(project));
}

export function deserializeProject(value: unknown): ValidationResult {
  if (!isRecord(value)) {
    return { ok: false, error: "Serialized project is not an object." };
  }

  if (value.format !== PROJECT_FORMAT) {
    return {
      ok: false,
      error: "File is not a Festival Lighting Studio project.",
    };
  }

  if (
    value.schemaVersion !== PROJECT_SCHEMA_VERSION &&
    value.schemaVersion !== LEGACY_PROJECT_SCHEMA_VERSION &&
    value.schemaVersion !== HUNG_FIXTURE_SCHEMA_VERSION &&
    value.schemaVersion !== PREVIOUS_PROJECT_SCHEMA_VERSION &&
    value.schemaVersion !== WAREHOUSE_LIGHTING_SCHEMA_VERSION &&
    value.schemaVersion !== ROOF_STRIP_SCHEMA_VERSION &&
    value.schemaVersion !== TEMPLATE_RIG_SCHEMA_VERSION &&
    value.schemaVersion !== CROWD_RIG_SCHEMA_VERSION &&
    value.schemaVersion !== FIXTURE_LAYOUT_SCHEMA_VERSION &&
    value.schemaVersion !== SCALE_RIG_SCHEMA_VERSION
  ) {
    return {
      ok: false,
      error: `Unsupported project schema version: ${String(value.schemaVersion)}.`,
    };
  }

  const migrated = migrateProjectData(value.project);
  const validated = validateLightingProject(migrated);
  if (!validated.ok) {
    return validated;
  }

  const generated = validated.project.show.generated;
  if (
    validated.project.analysis &&
    generated &&
    generated.schemaVersion !== SHOW_SCHEMA_VERSION
  ) {
    return {
      ok: true,
      project: generateProjectShow(validated.project, generated.settings),
    };
  }

  return validated;
}

export function deserializeProjectJson(json: string): ValidationResult {
  try {
    return deserializeProject(JSON.parse(json) as unknown);
  } catch {
    return { ok: false, error: "Project file is not valid JSON." };
  }
}

export function toProjectSummary(project: LightingProject): ProjectSummary {
  return {
    id: project.id,
    name: project.name,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    fixtureCount: project.fixtures.length,
  };
}
