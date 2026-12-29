import { createId } from "@/core/ids";
import { generateProjectShow } from "@/core/project/showMutations";
import {
  CROWD_RIG_SCHEMA_VERSION,
  FIXTURE_LAYOUT_SCHEMA_VERSION,
  HUNG_FIXTURE_SCHEMA_VERSION,
  LEGACY_PROJECT_SCHEMA_VERSION,
  PREVIOUS_PROJECT_SCHEMA_VERSION,
  PROJECT_SCHEMA_VERSION,
  ROOF_STRIP_SCHEMA_VERSION,
  SCALE_RIG_SCHEMA_VERSION,
  TEMPLATE_RIG_SCHEMA_VERSION,
  WAREHOUSE_LIGHTING_SCHEMA_VERSION,
} from "@/core/project/types";
import { validateLightingProject } from "@/core/project/validate";
import { aimMovingHeadAt } from "@/lighting/aim";
import { boothAimTarget } from "@/lighting/boothAim";
import {
  createInitialGroups,
  groupNameForFixture,
  INITIAL_GROUP_NAMES,
} from "@/lighting/groups";
import {
  createInitialInventory,
  templatePlacementByName,
} from "@/lighting/inventory";
import { FIXTURE_PROFILES } from "@/lighting/profiles";
import type { Fixture, FixtureGroup, FixtureProfile } from "@/lighting/types";
import { applyEdmMainstageRig } from "@/stage/edmMainstage";
import { createStageFromTemplate } from "@/stage/templates";
import type { Stage } from "@/stage/types";
import {
  createWarehouseRave,
  WAREHOUSE_RAVE_TEMPLATE_ID,
} from "@/stage/warehouseRave";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function remountTemplateFixtures(
  fixtures: unknown,
  templateId: string,
): unknown {
  if (!Array.isArray(fixtures)) {
    return fixtures;
  }

  const placements = templatePlacementByName(templateId);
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

function stageTemplateId(value: Record<string, unknown>): string {
  return isRecord(value.stage) && typeof value.stage.templateId === "string"
    ? value.stage.templateId
    : "edm-mainstage";
}

function migrateHungFixtures(
  value: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...value,
    schemaVersion: PREVIOUS_PROJECT_SCHEMA_VERSION,
    fixtures: remountTemplateFixtures(value.fixtures, stageTemplateId(value)),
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
    schemaVersion: WAREHOUSE_LIGHTING_SCHEMA_VERSION,
    stage,
    fixtures: remountTemplateFixtures(value.fixtures, stageTemplateId(value)),
  };
}

function preserveStageIds(previous: Stage, next: Stage): Stage {
  const previousByName = new Map(
    previous.objects.map((object) => [object.name, object]),
  );
  return {
    ...next,
    id: previous.id,
    objects: next.objects.map((object) => {
      const existing = previousByName.get(object.name);
      return existing ? { ...object, id: existing.id } : object;
    }),
  };
}

function ensureProfiles(profiles: unknown): FixtureProfile[] {
  const current = Array.isArray(profiles)
    ? (profiles.filter(isRecord) as unknown as FixtureProfile[])
    : [];
  const next = [...current];
  for (const profile of FIXTURE_PROFILES) {
    if (
      !next.some(
        (entry) => entry.id === profile.id || entry.type === profile.type,
      )
    ) {
      next.push({
        ...profile,
        defaultColor: { ...profile.defaultColor },
      });
    }
  }
  return next;
}

function ensureGroups(groups: unknown): FixtureGroup[] {
  const current = Array.isArray(groups)
    ? (groups.filter(isRecord) as unknown as FixtureGroup[])
    : [];
  const next = [...current];
  for (const group of createInitialGroups()) {
    if (!next.some((entry) => entry.name === group.name)) {
      next.push(group);
    }
  }
  return next;
}

const LEGACY_GROUP_NAMES = new Set(["Rear Beams", "Wash Fixtures", "LED Bars"]);

function dropLegacyGroups(
  groups: FixtureGroup[],
  fixtures: Fixture[],
): FixtureGroup[] {
  const used = new Set(fixtures.map((fixture) => fixture.groupId));
  const initial = new Set<string>(INITIAL_GROUP_NAMES);
  return groups.filter((group) => {
    if (initial.has(group.name) || used.has(group.id)) {
      return true;
    }
    return !LEGACY_GROUP_NAMES.has(group.name);
  });
}

function remountAndAddFixtures(
  fixtures: unknown,
  groups: FixtureGroup[],
  templateId: string,
): Fixture[] {
  const inventory = createInitialInventory(templateId);
  const previous = Array.isArray(fixtures) ? fixtures.filter(isRecord) : [];
  const previousByName = new Map(
    previous
      .filter((fixture) => typeof fixture.name === "string")
      .map((fixture) => [fixture.name as string, fixture]),
  );

  return inventory.fixtures.map((fresh) => {
    const existing = previousByName.get(fresh.name);
    const group =
      groups.find(
        (entry) => entry.name === groupNameForFixture(fresh.type, fresh.name),
      ) ?? groups[0];
    if (
      existing &&
      existing.type === fresh.type &&
      typeof existing.id === "string"
    ) {
      return {
        ...fresh,
        id: existing.id,
        groupId: group?.id ?? fresh.groupId,
        state: isRecord(existing.state)
          ? {
              ...fresh.state,
              ...(existing.state as unknown as Fixture["state"]),
            }
          : fresh.state,
      };
    }
    return {
      ...fresh,
      id: createId("fx"),
      groupId: group?.id ?? fresh.groupId,
    };
  });
}

function migrateWarehouseLighting(
  value: Record<string, unknown>,
): Record<string, unknown> {
  const templateId = stageTemplateId(value);
  const groups = ensureGroups(value.groups);
  const profiles = ensureProfiles(value.profiles);
  let stage = value.stage;

  if (
    templateId === WAREHOUSE_RAVE_TEMPLATE_ID &&
    isRecord(value.stage) &&
    Array.isArray(value.stage.objects)
  ) {
    stage = preserveStageIds(
      value.stage as unknown as Stage,
      createWarehouseRave(),
    );
  } else if (
    isRecord(value.stage) &&
    typeof value.stage.templateId === "string" &&
    Array.isArray(value.stage.objects)
  ) {
    stage = applyEdmMainstageRig(value.stage as unknown as Stage);
  }

  const migrated = {
    ...value,
    schemaVersion: TEMPLATE_RIG_SCHEMA_VERSION,
    stage,
    groups,
    profiles,
    fixtures: remountAndAddFixtures(value.fixtures, groups, templateId),
  };
  return finishMigratedProject(migrated);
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

  if (current.schemaVersion === WAREHOUSE_LIGHTING_SCHEMA_VERSION) {
    current = migrateWarehouseLighting(current);
  }

  if (current.schemaVersion === ROOF_STRIP_SCHEMA_VERSION) {
    current = migrateRoofStrips(current);
  }

  if (
    current.schemaVersion === TEMPLATE_RIG_SCHEMA_VERSION ||
    current.schemaVersion === CROWD_RIG_SCHEMA_VERSION ||
    current.schemaVersion === FIXTURE_LAYOUT_SCHEMA_VERSION ||
    current.schemaVersion === SCALE_RIG_SCHEMA_VERSION
  ) {
    current = migrateTemplateRig(current);
  }

  return current;
}

function migrateRoofStrips(
  value: Record<string, unknown>,
): Record<string, unknown> {
  const templateId = stageTemplateId(value);
  const groups = ensureGroups(value.groups);
  const migrated = {
    ...value,
    schemaVersion: TEMPLATE_RIG_SCHEMA_VERSION,
    groups,
    fixtures: remountAndAddFixtures(value.fixtures, groups, templateId),
  };
  return finishMigratedProject(migrated);
}

function finishMigratedProject(
  migrated: Record<string, unknown>,
): Record<string, unknown> {
  const validated = validateLightingProject(migrated);
  if (!validated.ok) {
    return migrated;
  }

  const generated = validated.project.show.generated;
  if (validated.project.analysis && generated) {
    return generateProjectShow(
      validated.project,
      generated.settings,
    ) as unknown as Record<string, unknown>;
  }

  return validated.project as unknown as Record<string, unknown>;
}

function aimBoothSpots(fixtures: Fixture[], templateId: string): Fixture[] {
  const target = boothAimTarget(templateId);
  return fixtures.map((fixture) => {
    if (fixture.type !== "moving-head-spot") {
      return fixture;
    }
    const aim = aimMovingHeadAt(fixture, target);
    return {
      ...fixture,
      state: {
        ...fixture.state,
        pan: aim.pan,
        tilt: aim.tilt,
      },
    };
  });
}

function migrateTemplateRig(
  value: Record<string, unknown>,
): Record<string, unknown> {
  const templateId = stageTemplateId(value);
  const groups = ensureGroups(value.groups);
  const profiles = ensureProfiles(value.profiles);
  let stage = value.stage;

  if (
    isRecord(value.stage) &&
    typeof value.stage.templateId === "string" &&
    Array.isArray(value.stage.objects)
  ) {
    stage = preserveStageIds(
      value.stage as unknown as Stage,
      createStageFromTemplate(templateId),
    );
  }

  const fixtures = aimBoothSpots(
    remountAndAddFixtures(value.fixtures, groups, templateId),
    templateId,
  );
  const migrated = {
    ...value,
    schemaVersion: PROJECT_SCHEMA_VERSION,
    stage,
    groups: dropLegacyGroups(groups, fixtures),
    profiles,
    fixtures,
  };
  return finishMigratedProject(migrated);
}
