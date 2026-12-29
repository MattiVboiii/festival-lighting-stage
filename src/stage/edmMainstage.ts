import { createId } from "@/core/ids";
import { vec3 } from "@/core/math";
import {
  createStageObject,
  type StageBlueprint,
} from "@/stage/blueprint";
import { festivalCrowdControl } from "@/stage/crowdControl";
import type { Stage } from "@/stage/types";

export const EDM_MAINSTAGE_TEMPLATE_ID = "edm-mainstage";

export const TRUSS_SECTION = 0.45;
export const TRUSS_CHORD_RADIUS = 0.028;

export const EDM_DECK_WIDTH = 36;
export const EDM_DECK_HEIGHT = 2.4;
export const EDM_DECK_DEPTH = 18;
export const EDM_DECK_TOP = 2.4;
export const EDM_ROOF_Y = 16.4;
export const EDM_TOWER_X = 16.6;
export const EDM_TOWER_Z = 1.8;
export const EDM_FRONT_TRUSS_Z = -7.2;
export const EDM_REAR_TRUSS_Z = 5.1;
export const EDM_MID_TRUSS_Z = -1.6;
export const EDM_STAGE_FRONT_Z = -EDM_DECK_DEPTH / 2;
export const EDM_STAGE_REAR_Z = EDM_DECK_DEPTH / 2;

const UPRIGHT_HEIGHT = EDM_ROOF_Y - EDM_DECK_TOP;
const UPRIGHT_Y = EDM_DECK_TOP + UPRIGHT_HEIGHT / 2;
const ROOF_SPAN = EDM_TOWER_X * 2;
const ROOF_RAIL_LENGTH = EDM_REAR_TRUSS_Z - EDM_FRONT_TRUSS_Z;
const ROOF_RAIL_Z = (EDM_FRONT_TRUSS_Z + EDM_REAR_TRUSS_Z) / 2;
const MID_SUPPORT_TOP = 14.2;
const MID_SUPPORT_HEIGHT = MID_SUPPORT_TOP - EDM_DECK_TOP;
const MID_SUPPORT_Y = EDM_DECK_TOP + MID_SUPPORT_HEIGHT / 2;
const CROWD_TRUSS_Y = 9.6;
const DELAY_TRUSS_Y = 8.8;

export const EDM_LIGHTING_TRUSSES = {
  rear: { y: 13.4, z: EDM_REAR_TRUSS_Z },
  upper: { y: EDM_ROOF_Y, z: EDM_TOWER_Z },
  frontRoof: { y: EDM_ROOF_Y, z: EDM_FRONT_TRUSS_Z },
  rearRoof: { y: EDM_ROOF_Y, z: EDM_REAR_TRUSS_Z },
  mid: { y: MID_SUPPORT_TOP, z: EDM_MID_TRUSS_Z },
  front: { y: 12.4, z: EDM_FRONT_TRUSS_Z },
  dancefloor: { y: CROWD_TRUSS_Y, z: -18.4 },
  delay: { y: DELAY_TRUSS_Y, z: -31.6 },
  leftCrowd: { y: 9.9, x: -15.4 },
  rightCrowd: { y: 9.9, x: 15.4 },
} as const;

export type { StageBlueprint };

export const EDM_MAINSTAGE_BLUEPRINT: StageBlueprint[] = [
  {
    name: "Festival Dancefloor",
    kind: "floor",
    position: vec3(0, 0.03, -24),
    size: vec3(52, 0.06, 48),
  },
  {
    name: "Main Deck",
    kind: "deck",
    position: vec3(0, EDM_DECK_HEIGHT / 2, 0),
    size: vec3(EDM_DECK_WIDTH, EDM_DECK_HEIGHT, EDM_DECK_DEPTH),
  },
  {
    name: "Center LED Wall",
    kind: "led-wall",
    position: vec3(0, 9.1, 7.6),
    size: vec3(20.4, 9.2, 0.45),
  },
  {
    name: "Left LED Screen",
    kind: "side-screen",
    position: vec3(-16.4, 7.6, 3.6),
    size: vec3(8.4, 6.1, 0.4),
    rotation: vec3(0, 18, 0),
  },
  {
    name: "Right LED Screen",
    kind: "side-screen",
    position: vec3(16.4, 7.6, 3.6),
    size: vec3(8.4, 6.1, 0.4),
    rotation: vec3(0, -18, 0),
  },
  {
    name: "DJ Platform",
    kind: "dj-platform",
    position: vec3(0, EDM_DECK_TOP + 0.28, 1.7),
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
    position: vec3(0, MID_SUPPORT_TOP, EDM_MID_TRUSS_Z),
    size: vec3(26.0, 0.5, 0.5),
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
    position: vec3(-13, MID_SUPPORT_Y, EDM_MID_TRUSS_Z),
    size: vec3(0.5, MID_SUPPORT_HEIGHT, 0.5),
  },
  {
    name: "Right Mid Support",
    kind: "truss",
    position: vec3(13, MID_SUPPORT_Y, EDM_MID_TRUSS_Z),
    size: vec3(0.5, MID_SUPPORT_HEIGHT, 0.5),
  },
  {
    name: "Dancefloor Lighting Truss",
    kind: "truss",
    position: vec3(0, CROWD_TRUSS_Y, EDM_LIGHTING_TRUSSES.dancefloor.z),
    size: vec3(34, 0.5, 0.5),
  },
  {
    name: "Delay Lighting Truss",
    kind: "truss",
    position: vec3(0, DELAY_TRUSS_Y, EDM_LIGHTING_TRUSSES.delay.z),
    size: vec3(30, 0.5, 0.5),
  },
  {
    name: "Left Crowd Longitudinal Truss",
    kind: "truss",
    position: vec3(EDM_LIGHTING_TRUSSES.leftCrowd.x, EDM_LIGHTING_TRUSSES.leftCrowd.y, -20),
    size: vec3(0.5, 0.5, 28),
  },
  {
    name: "Right Crowd Longitudinal Truss",
    kind: "truss",
    position: vec3(EDM_LIGHTING_TRUSSES.rightCrowd.x, EDM_LIGHTING_TRUSSES.rightCrowd.y, -20),
    size: vec3(0.5, 0.5, 28),
  },
  {
    name: "Left Dancefloor Support",
    kind: "truss",
    position: vec3(-17, CROWD_TRUSS_Y / 2, EDM_LIGHTING_TRUSSES.dancefloor.z),
    size: vec3(0.5, CROWD_TRUSS_Y, 0.5),
  },
  {
    name: "Right Dancefloor Support",
    kind: "truss",
    position: vec3(17, CROWD_TRUSS_Y / 2, EDM_LIGHTING_TRUSSES.dancefloor.z),
    size: vec3(0.5, CROWD_TRUSS_Y, 0.5),
  },
  {
    name: "Left Delay Support",
    kind: "truss",
    position: vec3(-15, DELAY_TRUSS_Y / 2, EDM_LIGHTING_TRUSSES.delay.z),
    size: vec3(0.5, DELAY_TRUSS_Y, 0.5),
  },
  {
    name: "Right Delay Support",
    kind: "truss",
    position: vec3(15, DELAY_TRUSS_Y / 2, EDM_LIGHTING_TRUSSES.delay.z),
    size: vec3(0.5, DELAY_TRUSS_Y, 0.5),
  },
  {
    name: "Left PA Wing",
    kind: "pa-wing",
    position: vec3(-20.2, 5.05, -1.2),
    size: vec3(2.6, 10.0, 3.4),
  },
  {
    name: "Right PA Wing",
    kind: "pa-wing",
    position: vec3(20.2, 5.05, -1.2),
    size: vec3(2.6, 10.0, 3.4),
  },
  {
    name: "Left Delay Tower",
    kind: "pa-wing",
    position: vec3(-16.8, 4.2, -30.4),
    size: vec3(2.1, 8.2, 2.1),
  },
  {
    name: "Right Delay Tower",
    kind: "pa-wing",
    position: vec3(16.8, 4.2, -30.4),
    size: vec3(2.1, 8.2, 2.1),
  },
  {
    name: "FOH Platform",
    kind: "ground-element",
    position: vec3(0, 1.15, -36.4),
    size: vec3(8.4, 2.3, 4.2),
  },
  {
    name: "Left Stair",
    kind: "ground-element",
    position: vec3(-14.6, EDM_DECK_HEIGHT / 2, 7.4),
    size: vec3(2.4, EDM_DECK_HEIGHT, 2.6),
  },
  {
    name: "Right Stair",
    kind: "ground-element",
    position: vec3(14.6, EDM_DECK_HEIGHT / 2, 7.4),
    size: vec3(2.4, EDM_DECK_HEIGHT, 2.6),
  },
  ...festivalCrowdControl({
    stageFrontZ: EDM_STAGE_FRONT_Z,
    stageHalfWidth: EDM_DECK_WIDTH / 2,
    stageRearZ: EDM_STAGE_REAR_Z,
    personX: 3.4,
    personZ: -16.8,
  }),
];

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
