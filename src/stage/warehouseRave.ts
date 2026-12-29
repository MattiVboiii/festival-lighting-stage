import { createId } from "@/core/ids";
import { vec3 } from "@/core/math";
import {
  blueprint,
  createStageObject,
  type StageBlueprint,
} from "@/stage/blueprint";
import { festivalCrowdControl } from "@/stage/crowdControl";
import type { Stage } from "@/stage/types";

export const WAREHOUSE_RAVE_TEMPLATE_ID = "warehouse-rave";

export const WAREHOUSE_HALL_WIDTH = 54;
export const WAREHOUSE_HALL_DEPTH = 70;
export const WAREHOUSE_HALL_HEIGHT = 15.8;
export const WAREHOUSE_WALL = 0.62;
export const WAREHOUSE_PILLAR_X = 15.4;
export const WAREHOUSE_PILLAR_SIZE = 1.18;
export const WAREHOUSE_BOOTH_Z = 18.6;
export const WAREHOUSE_STAGE_WIDTH = 22;
export const WAREHOUSE_STAGE_DEPTH = 11;
export const WAREHOUSE_STAGE_TOP = 1.92;
export const WAREHOUSE_TRUSS_Y = 12.7;
export const WAREHOUSE_STAGE_FRONT_Z =
  WAREHOUSE_BOOTH_Z - WAREHOUSE_STAGE_DEPTH / 2;
export const WAREHOUSE_STAGE_REAR_Z =
  WAREHOUSE_BOOTH_Z + WAREHOUSE_STAGE_DEPTH / 2;

export const WAREHOUSE_PILLAR_ZS = [-26, -18, -10, -2, 6, 14, 22, 30] as const;

export const WAREHOUSE_LIGHTING_TRUSSES = {
  rear: { y: 12.55, z: 22.4 },
  booth: { y: 11.35, z: 16.1 },
  mid: { y: 12.85, z: 1.4 },
  front: { y: 12.45, z: -16.2 },
  delay: { y: 12.15, z: -26.4 },
  left: { y: 13.05, x: -9.4 },
  right: { y: 13.05, x: 9.4 },
  center: { y: 13.25, z: -1.2 },
  boothCircle: { y: 8.55, z: 23.15 },
} as const;

const HALF_W = WAREHOUSE_HALL_WIDTH / 2;
const HALF_D = WAREHOUSE_HALL_DEPTH / 2;
const WALL_Y = WAREHOUSE_HALL_HEIGHT / 2;
const PILLAR_Y = WAREHOUSE_HALL_HEIGHT / 2;
const GIRDER_Y = 14.85;
const LONG_TRUSS_LENGTH = 46;
const LONG_TRUSS_Z = -1.2;

function pillarName(side: "Left" | "Right", index: number): string {
  return `${side} Pillar ${index + 1}`;
}

function addPillars(objects: StageBlueprint[]): void {
  WAREHOUSE_PILLAR_ZS.forEach((z, index) => {
    objects.push(
      blueprint(
        pillarName("Left", index),
        "pillar",
        vec3(-WAREHOUSE_PILLAR_X, PILLAR_Y, z),
        vec3(
          WAREHOUSE_PILLAR_SIZE,
          WAREHOUSE_HALL_HEIGHT,
          WAREHOUSE_PILLAR_SIZE,
        ),
      ),
      blueprint(
        pillarName("Right", index),
        "pillar",
        vec3(WAREHOUSE_PILLAR_X, PILLAR_Y, z),
        vec3(
          WAREHOUSE_PILLAR_SIZE,
          WAREHOUSE_HALL_HEIGHT,
          WAREHOUSE_PILLAR_SIZE,
        ),
      ),
    );
  });
}

function addRoofGirders(objects: StageBlueprint[]): void {
  [-WAREHOUSE_PILLAR_X, 0, WAREHOUSE_PILLAR_X].forEach((x, index) => {
    objects.push(
      blueprint(
        `Roof Longitudinal Girder ${index + 1}`,
        "prop",
        vec3(x, GIRDER_Y, 0),
        vec3(0.42, 0.72, WAREHOUSE_HALL_DEPTH - 1.4),
      ),
    );
  });

  WAREHOUSE_PILLAR_ZS.forEach((z, index) => {
    objects.push(
      blueprint(
        `Roof Cross Girder ${index + 1}`,
        "prop",
        vec3(0, GIRDER_Y + 0.18, z),
        vec3(WAREHOUSE_HALL_WIDTH - 1.6, 0.58, 0.38),
      ),
    );
  });
}

function addLightingRig(objects: StageBlueprint[]): void {
  const rear = WAREHOUSE_LIGHTING_TRUSSES.rear;
  const booth = WAREHOUSE_LIGHTING_TRUSSES.booth;
  const mid = WAREHOUSE_LIGHTING_TRUSSES.mid;
  const front = WAREHOUSE_LIGHTING_TRUSSES.front;
  const left = WAREHOUSE_LIGHTING_TRUSSES.left;
  const right = WAREHOUSE_LIGHTING_TRUSSES.right;

  objects.push(
    blueprint(
      "Rear Lighting Truss",
      "truss",
      vec3(0, rear.y, rear.z),
      vec3(28, 0.5, 0.5),
    ),
    blueprint(
      "Booth Lighting Truss",
      "truss",
      vec3(0, booth.y, booth.z),
      vec3(22, 0.5, 0.5),
    ),
    blueprint(
      "Mid Hall Lighting Truss",
      "truss",
      vec3(0, mid.y, mid.z),
      vec3(32, 0.5, 0.5),
    ),
    blueprint(
      "Front Dancefloor Truss",
      "truss",
      vec3(0, front.y, front.z),
      vec3(30, 0.5, 0.5),
    ),
    blueprint(
      "Rear Delay Lighting Truss",
      "truss",
      vec3(
        0,
        WAREHOUSE_LIGHTING_TRUSSES.delay.y,
        WAREHOUSE_LIGHTING_TRUSSES.delay.z,
      ),
      vec3(28, 0.5, 0.5),
    ),
    blueprint(
      "Left Longitudinal Truss",
      "truss",
      vec3(left.x, left.y, LONG_TRUSS_Z),
      vec3(0.5, 0.5, LONG_TRUSS_LENGTH),
    ),
    blueprint(
      "Right Longitudinal Truss",
      "truss",
      vec3(right.x, right.y, LONG_TRUSS_Z),
      vec3(0.5, 0.5, LONG_TRUSS_LENGTH),
    ),
    blueprint(
      "Center Ceiling Lighting Truss",
      "truss",
      vec3(0, WAREHOUSE_LIGHTING_TRUSSES.center.y, LONG_TRUSS_Z),
      vec3(0.5, 0.5, LONG_TRUSS_LENGTH),
    ),
  );

  const supports: Array<[string, number, number, number]> = [
    ["Left Rear Support", -14, rear.y / 2, rear.z],
    ["Right Rear Support", 14, rear.y / 2, rear.z],
    ["Left Booth Support", -11, booth.y / 2, booth.z],
    ["Right Booth Support", 11, booth.y / 2, booth.z],
    ["Left Mid Support", -16, mid.y / 2, mid.z],
    ["Right Mid Support", 16, mid.y / 2, mid.z],
    ["Left Front Support", -15, front.y / 2, front.z],
    ["Right Front Support", 15, front.y / 2, front.z],
    [
      "Left Delay Support",
      -14,
      WAREHOUSE_LIGHTING_TRUSSES.delay.y / 2,
      WAREHOUSE_LIGHTING_TRUSSES.delay.z,
    ],
    [
      "Right Delay Support",
      14,
      WAREHOUSE_LIGHTING_TRUSSES.delay.y / 2,
      WAREHOUSE_LIGHTING_TRUSSES.delay.z,
    ],
    [
      "Left Long Front Support",
      left.x,
      left.y / 2,
      LONG_TRUSS_Z - LONG_TRUSS_LENGTH / 2,
    ],
    [
      "Left Long Rear Support",
      left.x,
      left.y / 2,
      LONG_TRUSS_Z + LONG_TRUSS_LENGTH / 2,
    ],
    [
      "Right Long Front Support",
      right.x,
      right.y / 2,
      LONG_TRUSS_Z - LONG_TRUSS_LENGTH / 2,
    ],
    [
      "Right Long Rear Support",
      right.x,
      right.y / 2,
      LONG_TRUSS_Z + LONG_TRUSS_LENGTH / 2,
    ],
    [
      "Center Long Front Support",
      0,
      WAREHOUSE_LIGHTING_TRUSSES.center.y / 2,
      LONG_TRUSS_Z - LONG_TRUSS_LENGTH / 2,
    ],
    [
      "Center Long Rear Support",
      0,
      WAREHOUSE_LIGHTING_TRUSSES.center.y / 2,
      LONG_TRUSS_Z + LONG_TRUSS_LENGTH / 2,
    ],
  ];

  for (const [name, x, y, z] of supports) {
    const height = y * 2;
    objects.push(
      blueprint(name, "truss", vec3(x, y, z), vec3(0.5, height, 0.5)),
    );
  }

  WAREHOUSE_PILLAR_ZS.forEach((z, index) => {
    objects.push(
      blueprint(
        `Left Pillar Truss ${index + 1}`,
        "truss",
        vec3(-WAREHOUSE_PILLAR_X + 0.78, 7.4, z),
        vec3(0.38, 8.6, 0.38),
      ),
      blueprint(
        `Right Pillar Truss ${index + 1}`,
        "truss",
        vec3(WAREHOUSE_PILLAR_X - 0.78, 7.4, z),
        vec3(0.38, 8.6, 0.38),
      ),
    );
  });
}

function addHallShell(objects: StageBlueprint[]): void {
  objects.push(
    blueprint(
      "Concrete Dancefloor",
      "floor",
      vec3(0, 0.04, 0),
      vec3(WAREHOUSE_HALL_WIDTH, 0.08, WAREHOUSE_HALL_DEPTH),
    ),
    blueprint(
      "Warehouse Ceiling",
      "ceiling",
      vec3(0, WAREHOUSE_HALL_HEIGHT + 0.12, 0),
      vec3(WAREHOUSE_HALL_WIDTH + 0.4, 0.28, WAREHOUSE_HALL_DEPTH + 0.4),
    ),
    blueprint(
      "Left Warehouse Wall",
      "wall",
      vec3(-HALF_W - WAREHOUSE_WALL / 2, WALL_Y, 0),
      vec3(
        WAREHOUSE_WALL,
        WAREHOUSE_HALL_HEIGHT,
        WAREHOUSE_HALL_DEPTH + WAREHOUSE_WALL * 2,
      ),
    ),
    blueprint(
      "Right Warehouse Wall",
      "wall",
      vec3(HALF_W + WAREHOUSE_WALL / 2, WALL_Y, 0),
      vec3(
        WAREHOUSE_WALL,
        WAREHOUSE_HALL_HEIGHT,
        WAREHOUSE_HALL_DEPTH + WAREHOUSE_WALL * 2,
      ),
    ),
    blueprint(
      "Rear Warehouse Wall",
      "wall",
      vec3(0, WALL_Y, HALF_D + WAREHOUSE_WALL / 2),
      vec3(WAREHOUSE_HALL_WIDTH, WAREHOUSE_HALL_HEIGHT, WAREHOUSE_WALL),
    ),
    blueprint(
      "Front Wall Left",
      "wall",
      vec3(-16.4, WALL_Y, -HALF_D - WAREHOUSE_WALL / 2),
      vec3(21.2, WAREHOUSE_HALL_HEIGHT, WAREHOUSE_WALL),
    ),
    blueprint(
      "Front Wall Right",
      "wall",
      vec3(16.4, WALL_Y, -HALF_D - WAREHOUSE_WALL / 2),
      vec3(21.2, WAREHOUSE_HALL_HEIGHT, WAREHOUSE_WALL),
    ),
    blueprint(
      "Loading Bay Header",
      "wall",
      vec3(0, 13.15, -HALF_D - WAREHOUSE_WALL / 2),
      vec3(11.6, 5.3, WAREHOUSE_WALL),
    ),
    blueprint(
      "Loading Bay Shutter",
      "prop",
      vec3(0, 5.15, -HALF_D + 0.08),
      vec3(11.2, 10.3, 0.16),
    ),
  );
}

function addBoothAndSound(objects: StageBlueprint[]): void {
  objects.push(
    blueprint(
      "Main Stage Deck",
      "deck",
      vec3(0, WAREHOUSE_STAGE_TOP / 2, WAREHOUSE_BOOTH_Z),
      vec3(WAREHOUSE_STAGE_WIDTH, WAREHOUSE_STAGE_TOP, WAREHOUSE_STAGE_DEPTH),
    ),
    blueprint(
      "DJ Booth",
      "dj-platform",
      vec3(0, WAREHOUSE_STAGE_TOP + 0.42, WAREHOUSE_BOOTH_Z - 0.15),
      vec3(5.6, 0.84, 2.8),
    ),
    blueprint(
      "Booth LED Backdrop",
      "led-wall",
      vec3(0, 6.35, WAREHOUSE_STAGE_REAR_Z - 0.25),
      vec3(16.8, 8.2, 0.32),
    ),
    blueprint(
      "Left LED Column",
      "side-screen",
      vec3(-10.2, 5.5, WAREHOUSE_STAGE_REAR_Z - 0.45),
      vec3(1.25, 7.2, 0.28),
    ),
    blueprint(
      "Right LED Column",
      "side-screen",
      vec3(10.2, 5.5, WAREHOUSE_STAGE_REAR_Z - 0.45),
      vec3(1.25, 7.2, 0.28),
    ),
    blueprint(
      "Booth Circle Truss",
      "truss",
      vec3(0, 8.55, 23.15),
      vec3(7.4, 0.42, 0.42),
    ),
    blueprint(
      "Left DJ Cage",
      "prop",
      vec3(-3.15, WAREHOUSE_STAGE_TOP + 0.95, WAREHOUSE_BOOTH_Z - 0.1),
      vec3(0.08, 1.7, 2.6),
    ),
    blueprint(
      "Right DJ Cage",
      "prop",
      vec3(3.15, WAREHOUSE_STAGE_TOP + 0.95, WAREHOUSE_BOOTH_Z - 0.1),
      vec3(0.08, 1.7, 2.6),
    ),
    blueprint(
      "Rear DJ Cage",
      "prop",
      vec3(0, WAREHOUSE_STAGE_TOP + 0.95, WAREHOUSE_BOOTH_Z + 1.45),
      vec3(6.3, 1.7, 0.08),
    ),
    blueprint(
      "Left Speaker Stack",
      "pa-wing",
      vec3(-8.6, 4.23, 20.4),
      vec3(2.3, 8.3, 2.6),
    ),
    blueprint(
      "Right Speaker Stack",
      "pa-wing",
      vec3(8.6, 4.23, 20.4),
      vec3(2.3, 8.3, 2.6),
    ),
    blueprint(
      "Left Sub Stack",
      "pa-wing",
      vec3(-11.4, 1.43, 19.6),
      vec3(2.6, 2.7, 2.2),
    ),
    blueprint(
      "Right Sub Stack",
      "pa-wing",
      vec3(11.4, 1.43, 19.6),
      vec3(2.6, 2.7, 2.2),
    ),
    blueprint(
      "Left Flown Array",
      "pa-wing",
      vec3(-11.2, 9.15, 8.4),
      vec3(1.5, 4.8, 1.3),
    ),
    blueprint(
      "Right Flown Array",
      "pa-wing",
      vec3(11.2, 9.15, 8.4),
      vec3(1.5, 4.8, 1.3),
    ),
    blueprint(
      "Left Delay Stack",
      "pa-wing",
      vec3(-12.6, 3.48, -8.5),
      vec3(1.8, 6.8, 1.8),
    ),
    blueprint(
      "Right Delay Stack",
      "pa-wing",
      vec3(12.6, 3.48, -8.5),
      vec3(1.8, 6.8, 1.8),
    ),
    blueprint(
      "Left DJ Monitor",
      "prop",
      vec3(-2.15, WAREHOUSE_STAGE_TOP + 0.22, WAREHOUSE_BOOTH_Z - 1.55),
      vec3(0.7, 0.42, 0.55),
    ),
    blueprint(
      "Right DJ Monitor",
      "prop",
      vec3(2.15, WAREHOUSE_STAGE_TOP + 0.22, WAREHOUSE_BOOTH_Z - 1.55),
      vec3(0.7, 0.42, 0.55),
    ),
  );
}

function addIndustrialDressing(objects: StageBlueprint[]): void {
  objects.push(
    blueprint(
      "Left HVAC Duct",
      "prop",
      vec3(-8.8, 14.15, 0),
      vec3(1.35, 0.85, 62),
    ),
    blueprint(
      "Right HVAC Duct",
      "prop",
      vec3(8.8, 14.15, 0),
      vec3(1.35, 0.85, 62),
    ),
    blueprint(
      "Center Cable Tray",
      "prop",
      vec3(0, 14.35, 0),
      vec3(0.55, 0.12, 64),
    ),
    blueprint(
      "Left Wall Pipe Run",
      "prop",
      vec3(-26.35, 11.6, 0),
      vec3(0.28, 0.28, 64),
    ),
    blueprint(
      "Right Wall Pipe Run",
      "prop",
      vec3(26.35, 12.4, 0),
      vec3(0.22, 0.22, 64),
    ),
    blueprint(
      "VIP Mezzanine",
      "prop",
      vec3(23.15, 5.15, -1.5),
      vec3(6.4, 0.28, 28),
    ),
    blueprint(
      "VIP Rail",
      "prop",
      vec3(19.85, 5.85, -1.5),
      vec3(0.08, 1.15, 28),
    ),
    blueprint(
      "VIP Stair",
      "ground-element",
      vec3(22.4, 2.55, -16.8),
      vec3(2.2, 5.1, 3.4),
    ),
    blueprint(
      "Left Loading Dock",
      "prop",
      vec3(-23.6, 0.62, -28.4),
      vec3(6.2, 1.24, 8.4),
    ),
    blueprint(
      "Left Stage Stair",
      "ground-element",
      vec3(-9.4, WAREHOUSE_STAGE_TOP / 2, WAREHOUSE_STAGE_REAR_Z - 1.4),
      vec3(2.1, WAREHOUSE_STAGE_TOP, 2.6),
    ),
    blueprint(
      "Right Stage Stair",
      "ground-element",
      vec3(9.4, WAREHOUSE_STAGE_TOP / 2, WAREHOUSE_STAGE_REAR_Z - 1.4),
      vec3(2.1, WAREHOUSE_STAGE_TOP, 2.6),
    ),
    blueprint(
      "Hall Cable Ramp",
      "prop",
      vec3(0, 0.08, 8.6),
      vec3(8.4, 0.08, 0.55),
    ),
    ...festivalCrowdControl({
      stageFrontZ: WAREHOUSE_STAGE_FRONT_Z,
      stageHalfWidth: WAREHOUSE_STAGE_WIDTH / 2,
      stageRearZ: WAREHOUSE_STAGE_REAR_Z,
      personX: 2.8,
      personZ: 6.4,
    }),
  );
}

export const WAREHOUSE_RAVE_BLUEPRINT: StageBlueprint[] = (() => {
  const objects: StageBlueprint[] = [];
  addHallShell(objects);
  addPillars(objects);
  addRoofGirders(objects);
  addLightingRig(objects);
  addBoothAndSound(objects);
  addIndustrialDressing(objects);
  return objects;
})();

export function createWarehouseRave(): Stage {
  return {
    id: createId("stage"),
    name: "Underground Warehouse Rave",
    templateId: WAREHOUSE_RAVE_TEMPLATE_ID,
    objects: WAREHOUSE_RAVE_BLUEPRINT.map(createStageObject),
  };
}
