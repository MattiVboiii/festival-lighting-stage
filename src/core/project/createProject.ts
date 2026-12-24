import { createId, nowIso } from "@/core/ids";
import {
  PROJECT_SCHEMA_VERSION,
  type LightingProject,
  type LightingShow,
} from "@/core/project/types";
import { createInitialInventory } from "@/lighting/inventory";
import { FIXTURE_PROFILES } from "@/lighting/profiles";
import { createEdmMainstage } from "@/stage/edmMainstage";

function createEmptyShow(): LightingShow {
  return {
    id: createId("show"),
    name: "Main Show",
    cues: [],
    generated: null,
  };
}

export function createLightingProject(name: string): LightingProject {
  const timestamp = nowIso();
  const inventory = createInitialInventory();

  return {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    id: createId("proj"),
    name: name.trim() || "Untitled Project",
    createdAt: timestamp,
    updatedAt: timestamp,
    stage: createEdmMainstage(),
    fixtures: inventory.fixtures,
    groups: inventory.groups,
    profiles: FIXTURE_PROFILES.map((profile) => ({
      ...profile,
      defaultColor: { ...profile.defaultColor },
    })),
    show: createEmptyShow(),
    audio: null,
    analysis: null,
  };
}
