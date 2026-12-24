import { createId } from "@/core/ids";
import { UNIT_SCALE, vec3 } from "@/core/math";
import type { Stage, StageObject, StageObjectKind } from "@/stage/types";

export const EDM_MAINSTAGE_TEMPLATE_ID = "edm-mainstage";

export const TRUSS_SECTION = 0.45;
export const TRUSS_CHORD_RADIUS = 0.028;

export const EDM_DECK_TOP = 2;
export const EDM_ROOF_Y = 15.7;
export const EDM_TOWER_X = 12.6;
export const EDM_TOWER_Z = 1.8;
export const EDM_FRONT_TRUSS_Z = -6.4;
export const EDM_REAR_TRUSS_Z = 4.35;
export const EDM_MID_TRUSS_Z = -1.6;

const UPRIGHT_HEIGHT = EDM_ROOF_Y - EDM_DECK_TOP;
const UPRIGHT_Y = EDM_DECK_TOP + UPRIGHT_HEIGHT / 2;
const ROOF_SPAN = EDM_TOWER_X * 2;
const ROOF_RAIL_LENGTH = EDM_REAR_TRUSS_Z - EDM_FRONT_TRUSS_Z;
const ROOF_RAIL_Z = (EDM_FRONT_TRUSS_Z + EDM_REAR_TRUSS_Z) / 2;
const MID_SUPPORT_HEIGHT = 13.6 - EDM_DECK_TOP;
const MID_SUPPORT_Y = EDM_DECK_TOP + MID_SUPPORT_HEIGHT / 2;

export const EDM_LIGHTING_TRUSSES = {
  rear: { y: 12.9, z: EDM_REAR_TRUSS_Z },
  upper: { y: EDM_ROOF_Y, z: EDM_TOWER_Z },
  front: { y: 11.9, z: EDM_FRONT_TRUSS_Z },
} as const;

export interface StageBlueprint {
  name: string;
  kind: StageObjectKind;
  position: ReturnType<typeof vec3>;
  size: ReturnType<typeof vec3>;
  rotation?: ReturnType<typeof vec3>;
}

export const EDM_MAINSTAGE_BLUEPRINT: StageBlueprint[] = [
  {
    name: "Main Deck",
    kind: "deck",
    position: vec3(0, 1.0, 0),
    size: vec3(28, 2.0, 16),
  },
  {
    name: "Center LED Wall",
    kind: "led-wall",
    position: vec3(0, 8.4, 6.7),
    size: vec3(16.4, 8.2, 0.45),
  },
  {
    name: "Left LED Screen",
    kind: "side-screen",
    position: vec3(-13.2, 7.2, 3.4),
    size: vec3(7.6, 5.6, 0.4),
    rotation: vec3(0, 18, 0),
  },
  {
    name: "Right LED Screen",
    kind: "side-screen",
    position: vec3(13.2, 7.2, 3.4),
    size: vec3(7.6, 5.6, 0.4),
    rotation: vec3(0, -18, 0),
  },
  {
    name: "DJ Platform",
    kind: "dj-platform",
    position: vec3(0, 2.28, 1.7),
    size: vec3(6.4, 0.56, 3.6),
  },
  {
    name: "Left Stage Tower",
    kind: "tower",
    position: vec3(-EDM_TOWER_X, UPRIGHT_Y, EDM_TOWER_Z),
    size: vec3(2.6, UPRIGHT_HEIGHT, 2.6),
  },
  {
    name: "Right Stage Tower",
    kind: "tower",
    position: vec3(EDM_TOWER_X, UPRIGHT_Y, EDM_TOWER_Z),
    size: vec3(2.6, UPRIGHT_HEIGHT, 2.6),
  },
  {
    name: "Upper Roof Truss",
    kind: "truss",
    position: vec3(0, EDM_ROOF_Y, EDM_TOWER_Z),
    size: vec3(ROOF_SPAN, 0.5, 0.5),
  },
  {
    name: "Front Roof Truss",
    kind: "truss",
    position: vec3(0, EDM_ROOF_Y, EDM_FRONT_TRUSS_Z),
    size: vec3(ROOF_SPAN, 0.5, 0.5),
  },
  {
    name: "Rear Roof Truss",
    kind: "truss",
    position: vec3(0, EDM_ROOF_Y, EDM_REAR_TRUSS_Z),
    size: vec3(ROOF_SPAN, 0.5, 0.5),
  },
  {
    name: "Left Roof Rail",
    kind: "truss",
    position: vec3(-EDM_TOWER_X, EDM_ROOF_Y, ROOF_RAIL_Z),
    size: vec3(0.5, 0.5, ROOF_RAIL_LENGTH),
  },
  {
    name: "Right Roof Rail",
    kind: "truss",
    position: vec3(EDM_TOWER_X, EDM_ROOF_Y, ROOF_RAIL_Z),
    size: vec3(0.5, 0.5, ROOF_RAIL_LENGTH),
  },
  {
    name: "Front Lighting Truss",
    kind: "truss",
    position: vec3(0, EDM_LIGHTING_TRUSSES.front.y, EDM_FRONT_TRUSS_Z),
    size: vec3(ROOF_SPAN, 0.5, 0.5),
  },
  {
    name: "Rear Lighting Truss",
    kind: "truss",
    position: vec3(0, EDM_LIGHTING_TRUSSES.rear.y, EDM_REAR_TRUSS_Z),
    size: vec3(ROOF_SPAN, 0.5, 0.5),
  },
  {
    name: "Mid Lighting Truss",
    kind: "truss",
    position: vec3(0, 13.6, EDM_MID_TRUSS_Z),
    size: vec3(22.0, 0.5, 0.5),
  },
  {
    name: "Left Vertical Truss",
    kind: "truss",
    position: vec3(-EDM_TOWER_X, UPRIGHT_Y, EDM_FRONT_TRUSS_Z),
    size: vec3(0.5, UPRIGHT_HEIGHT, 0.5),
  },
  {
    name: "Right Vertical Truss",
    kind: "truss",
    position: vec3(EDM_TOWER_X, UPRIGHT_Y, EDM_FRONT_TRUSS_Z),
    size: vec3(0.5, UPRIGHT_HEIGHT, 0.5),
  },
  {
    name: "Left Rear Truss",
    kind: "truss",
    position: vec3(-EDM_TOWER_X, UPRIGHT_Y, EDM_REAR_TRUSS_Z),
    size: vec3(0.5, UPRIGHT_HEIGHT, 0.5),
  },
  {
    name: "Right Rear Truss",
    kind: "truss",
    position: vec3(EDM_TOWER_X, UPRIGHT_Y, EDM_REAR_TRUSS_Z),
    size: vec3(0.5, UPRIGHT_HEIGHT, 0.5),
  },
  {
    name: "Left Mid Support",
    kind: "truss",
    position: vec3(-11, MID_SUPPORT_Y, EDM_MID_TRUSS_Z),
    size: vec3(0.5, MID_SUPPORT_HEIGHT, 0.5),
  },
  {
    name: "Right Mid Support",
    kind: "truss",
    position: vec3(11, MID_SUPPORT_Y, EDM_MID_TRUSS_Z),
    size: vec3(0.5, MID_SUPPORT_HEIGHT, 0.5),
  },
  {
    name: "Left PA Wing",
    kind: "pa-wing",
    position: vec3(-16.4, 4.4, -1.2),
    size: vec3(2.4, 8.8, 3.2),
  },
  {
    name: "Right PA Wing",
    kind: "pa-wing",
    position: vec3(16.4, 4.4, -1.2),
    size: vec3(2.4, 8.8, 3.2),
  },
  {
    name: "Front Barrier",
    kind: "ground-element",
    position: vec3(0, 0.55, -11.4),
    size: vec3(22.0, 1.1, 0.18),
  },
  {
    name: "Left Stair",
    kind: "ground-element",
    position: vec3(-10.4, 0.7, -8.6),
    size: vec3(2.4, 1.4, 2.2),
  },
  {
    name: "Right Stair",
    kind: "ground-element",
    position: vec3(10.4, 0.7, -8.6),
    size: vec3(2.4, 1.4, 2.2),
  },
];

function createStageObject(spec: StageBlueprint): StageObject {
  return {
    id: createId("stg"),
    name: spec.name,
    kind: spec.kind,
    position: spec.position,
    rotation: spec.rotation ?? vec3(0, 0, 0),
    scale: { ...UNIT_SCALE },
    size: spec.size,
    visible: true,
  };
}

export function createEdmMainstage(): Stage {
  return {
    id: createId("stage"),
    name: "EDM Mainstage",
    templateId: EDM_MAINSTAGE_TEMPLATE_ID,
    objects: EDM_MAINSTAGE_BLUEPRINT.map(createStageObject),
  };
}

export function applyEdmMainstageRig(stage: Stage): Stage {
  if (stage.templateId !== EDM_MAINSTAGE_TEMPLATE_ID) {
    return stage;
  }

  const objects = [...stage.objects];
  for (const spec of EDM_MAINSTAGE_BLUEPRINT) {
    const index = objects.findIndex((object) => object.name === spec.name);
    if (index >= 0) {
      const current = objects[index];
      if (!current) {
        continue;
      }
      objects[index] = {
        ...current,
        kind: spec.kind,
        position: spec.position,
        rotation: spec.rotation ?? vec3(0, 0, 0),
        size: spec.size,
      };
      continue;
    }
    objects.push(createStageObject(spec));
  }

  return { ...stage, objects };
}
