import { createId, nowIso } from "@/core/ids";
import {
  PROJECT_SCHEMA_VERSION,
  type LightingProject,
  type LightingShow,
} from "@/core/project/types";
import { createInitialInventory } from "@/lighting/inventory";
import { FIXTURE_PROFILES } from "@/lighting/profiles";
import { EDM_MAINSTAGE_TEMPLATE_ID } from "@/stage/edmMainstage";
import {
  createStageFromTemplate,
  isKnownTemplateId,
} from "@/stage/templates";

function createEmptyShow(): LightingShow {
  return {
    id: createId("show"),
    name: "Main Show",
    cues: [],
    generated: null,
  };
}

export function createLightingProject(
  name: string,
  templateId: string = EDM_MAINSTAGE_TEMPLATE_ID,
): LightingProject {
  const timestamp = nowIso();
  const resolvedTemplateId = isKnownTemplateId(templateId)
    ? templateId
    : EDM_MAINSTAGE_TEMPLATE_ID;
  const inventory = createInitialInventory(resolvedTemplateId);

  return {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    id: createId("proj"),
    name: name.trim() || "Untitled Project",
    createdAt: timestamp,
    updatedAt: timestamp,
    stage: createStageFromTemplate(resolvedTemplateId),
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
