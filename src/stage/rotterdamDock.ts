import { createId } from "@/core/ids";
import { vec3 } from "@/core/math";
import {
  blueprint,
  createStageObject,
  type StageBlueprint,
} from "@/stage/blueprint";
import { festivalCrowdControl } from "@/stage/crowdControl";
import type { Stage } from "@/stage/types";

export const ROTTERDAM_DOCK_TEMPLATE_ID = "rotterdam-dock";

export const ROTTERDAM_HALL_WIDTH = 72;
export const ROTTERDAM_HALL_DEPTH = 88;
export const ROTTERDAM_HALL_HEIGHT = 23.2;
export const ROTTERDAM_WALL = 0.7;
export const ROTTERDAM_COLUMN_X = 28.8;
export const ROTTERDAM_COLUMN_SIZE = 0.92;
export const ROTTERDAM_STAGE_Z = 28.2;
export const ROTTERDAM_STAGE_TOP = 2.45;
export const ROTTERDAM_STAGE_WIDTH = 44;
export const ROTTERDAM_STAGE_DEPTH = 16.4;
export const ROTTERDAM_WALL_FIXTURE_X = 35.35;

export const ROTTERDAM_COLUMN_ZS = [-36, -18, 0, 18] as const;

export const ROTTERDAM_LIGHTING_TRUSSES = {
  stageRear: { y: 17.15, z: 33.4 },
  stageFront: { y: 15.25, z: 19.85 },
  hallMid: { y: 18.55, z: 5.2 },
  hallFront: { y: 17.95, z: -14.5 },
  hallRear: { y: 17.55, z: -30.2 },
  left: { y: 19.05, x: -15.2 },
  right: { y: 19.05, x: 15.2 },
  center: { y: 19.35, z: -2.4 },
  centerHang: { y: 16.7, z: 5.0 },
  roofSpine: { y: 21.35 },
  roofPortal: { y: 21.63 },
} as const;

const HALF_W = ROTTERDAM_HALL_WIDTH / 2;
const HALF_D = ROTTERDAM_HALL_DEPTH / 2;
const WALL_Y = ROTTERDAM_HALL_HEIGHT / 2;
const COLUMN_Y = ROTTERDAM_HALL_HEIGHT / 2;
const ROOF_TRUSS_Y = 21.35;
const LONG_TRUSS_LENGTH = 58;
const LONG_TRUSS_Z = -2.4;
const STAGE_HALF_W = ROTTERDAM_STAGE_WIDTH / 2;
const STAGE_FRONT_Z = ROTTERDAM_STAGE_Z - ROTTERDAM_STAGE_DEPTH / 2;
const STAGE_REAR_Z = ROTTERDAM_STAGE_Z + ROTTERDAM_STAGE_DEPTH / 2;

function columnName(side: "Left" | "Right", index: number): string {
  return `${side} Dock Column ${index + 1}`;
}

function addHallShell(objects: StageBlueprint[]): void {
  objects.push(
    blueprint(
      "Dock Plate Floor",
      "floor",
      vec3(0, 0.04, 0),
      vec3(ROTTERDAM_HALL_WIDTH, 0.08, ROTTERDAM_HALL_DEPTH),
    ),
    blueprint(
      "Dock Hall Ceiling",
      "ceiling",
      vec3(0, ROTTERDAM_HALL_HEIGHT + 0.14, 0),
      vec3(ROTTERDAM_HALL_WIDTH + 0.5, 0.32, ROTTERDAM_HALL_DEPTH + 0.5),
    ),
    blueprint(
      "Left Dock Wall",
      "wall",
      vec3(-HALF_W - ROTTERDAM_WALL / 2, WALL_Y, 0),
      vec3(ROTTERDAM_WALL, ROTTERDAM_HALL_HEIGHT, ROTTERDAM_HALL_DEPTH + ROTTERDAM_WALL * 2),
    ),
    blueprint(
      "Right Dock Wall",
      "wall",
      vec3(HALF_W + ROTTERDAM_WALL / 2, WALL_Y, 0),
      vec3(ROTTERDAM_WALL, ROTTERDAM_HALL_HEIGHT, ROTTERDAM_HALL_DEPTH + ROTTERDAM_WALL * 2),
    ),
    blueprint(
      "Rear Dock Wall",
      "wall",
      vec3(0, WALL_Y, HALF_D + ROTTERDAM_WALL / 2),
      vec3(ROTTERDAM_HALL_WIDTH, ROTTERDAM_HALL_HEIGHT, ROTTERDAM_WALL),
    ),
    blueprint(
      "Front Dock Wall Left",
      "wall",
      vec3(-22.4, WALL_Y, -HALF_D - ROTTERDAM_WALL / 2),
      vec3(27.2, ROTTERDAM_HALL_HEIGHT, ROTTERDAM_WALL),
    ),
    blueprint(
      "Front Dock Wall Right",
      "wall",
      vec3(22.4, WALL_Y, -HALF_D - ROTTERDAM_WALL / 2),
      vec3(27.2, ROTTERDAM_HALL_HEIGHT, ROTTERDAM_WALL),
    ),
    blueprint(
      "Front Dock Header",
      "wall",
      vec3(0, 19.4, -HALF_D - ROTTERDAM_WALL / 2),
      vec3(17.6, 7.6, ROTTERDAM_WALL),
    ),
    blueprint(
      "Front Dock Gate",
      "prop",
      vec3(0, 7.55, -HALF_D + 0.1),
      vec3(17.1, 15.1, 0.18),
    ),
  );
}

function addColumnsAndRoof(objects: StageBlueprint[]): void {
  ROTTERDAM_COLUMN_ZS.forEach((z, index) => {
    objects.push(
      blueprint(
        columnName("Left", index),
        "pillar",
        vec3(-ROTTERDAM_COLUMN_X, COLUMN_Y, z),
        vec3(ROTTERDAM_COLUMN_SIZE, ROTTERDAM_HALL_HEIGHT, ROTTERDAM_COLUMN_SIZE),
      ),
      blueprint(
        columnName("Right", index),
        "pillar",
        vec3(ROTTERDAM_COLUMN_X, COLUMN_Y, z),
        vec3(ROTTERDAM_COLUMN_SIZE, ROTTERDAM_HALL_HEIGHT, ROTTERDAM_COLUMN_SIZE),
      ),
    );
  });

  [-18, 0, 18].forEach((x, index) => {
    objects.push(
      blueprint(
        `Roof Spine Truss ${index + 1}`,
        "truss",
        vec3(x, ROOF_TRUSS_Y, 0),
        vec3(0.5, 0.5, ROTTERDAM_HALL_DEPTH - 2.4),
      ),
    );
  });

  [-36, -18, 0, 18, 34].forEach((z, index) => {
    objects.push(
      blueprint(
        `Roof Portal Truss ${index + 1}`,
        "truss",
        vec3(0, ROOF_TRUSS_Y + 0.28, z),
        vec3(ROTTERDAM_HALL_WIDTH - 3.2, 0.5, 0.5),
      ),
    );
  });
}

function addLightingRig(objects: StageBlueprint[]): void {
  const stageRear = ROTTERDAM_LIGHTING_TRUSSES.stageRear;
  const stageFront = ROTTERDAM_LIGHTING_TRUSSES.stageFront;
  const hallMid = ROTTERDAM_LIGHTING_TRUSSES.hallMid;
  const hallFront = ROTTERDAM_LIGHTING_TRUSSES.hallFront;
  const hallRear = ROTTERDAM_LIGHTING_TRUSSES.hallRear;
  const left = ROTTERDAM_LIGHTING_TRUSSES.left;
  const right = ROTTERDAM_LIGHTING_TRUSSES.right;

  objects.push(
    blueprint(
      "Stage Rear Lighting Truss",
      "truss",
      vec3(0, stageRear.y, stageRear.z),
      vec3(36, 0.5, 0.5),
    ),
    blueprint(
      "Stage Front Lighting Truss",
      "truss",
      vec3(0, stageFront.y, stageFront.z),
      vec3(38, 0.5, 0.5),
    ),
    blueprint(
      "Hall Mid Lighting Truss",
      "truss",
      vec3(0, hallMid.y, hallMid.z),
      vec3(40, 0.5, 0.5),
    ),
    blueprint(
      "Hall Front Lighting Truss",
      "truss",
      vec3(0, hallFront.y, hallFront.z),
      vec3(36, 0.5, 0.5),
    ),
    blueprint(
      "Hall Rear Lighting Truss",
      "truss",
      vec3(0, hallRear.y, hallRear.z),
      vec3(34, 0.5, 0.5),
    ),
    blueprint(
      "Left Ceiling Longitudinal Truss",
      "truss",
      vec3(left.x, left.y, LONG_TRUSS_Z),
      vec3(0.5, 0.5, LONG_TRUSS_LENGTH),
    ),
    blueprint(
      "Right Ceiling Longitudinal Truss",
      "truss",
      vec3(right.x, right.y, LONG_TRUSS_Z),
      vec3(0.5, 0.5, LONG_TRUSS_LENGTH),
    ),
    blueprint(
      "Center Ceiling Lighting Truss",
      "truss",
      vec3(0, ROTTERDAM_LIGHTING_TRUSSES.center.y, LONG_TRUSS_Z),
      vec3(0.5, 0.5, LONG_TRUSS_LENGTH),
    ),
    blueprint(
      "Center Hang Front Truss",
      "truss",
      vec3(0, 16.7, 1.4),
      vec3(14, 0.45, 0.45),
    ),
    blueprint(
      "Center Hang Rear Truss",
      "truss",
      vec3(0, 16.7, 8.6),
      vec3(14, 0.45, 0.45),
    ),
    blueprint(
      "Center Hang Left Truss",
      "truss",
      vec3(-7, 16.7, 5.0),
      vec3(0.45, 0.45, 7.2),
    ),
    blueprint(
      "Center Hang Right Truss",
      "truss",
      vec3(7, 16.7, 5.0),
      vec3(0.45, 0.45, 7.2),
    ),
  );

  const supports: Array<[string, number, number, number]> = [
    ["Left Stage Rear Support", -18, stageRear.y / 2, stageRear.z],
    ["Right Stage Rear Support", 18, stageRear.y / 2, stageRear.z],
    ["Left Stage Front Support", -19, stageFront.y / 2, stageFront.z],
    ["Right Stage Front Support", 19, stageFront.y / 2, stageFront.z],
    ["Left Hall Mid Support", -20, hallMid.y / 2, hallMid.z],
    ["Right Hall Mid Support", 20, hallMid.y / 2, hallMid.z],
    ["Left Hall Front Support", -18, hallFront.y / 2, hallFront.z],
    ["Right Hall Front Support", 18, hallFront.y / 2, hallFront.z],
    ["Left Hall Rear Support", -17, hallRear.y / 2, hallRear.z],
    ["Right Hall Rear Support", 17, hallRear.y / 2, hallRear.z],
    ["Left Long Front Support", left.x, left.y / 2, LONG_TRUSS_Z - LONG_TRUSS_LENGTH / 2],
    ["Left Long Rear Support", left.x, left.y / 2, LONG_TRUSS_Z + LONG_TRUSS_LENGTH / 2],
    ["Right Long Front Support", right.x, right.y / 2, LONG_TRUSS_Z - LONG_TRUSS_LENGTH / 2],
    ["Right Long Rear Support", right.x, right.y / 2, LONG_TRUSS_Z + LONG_TRUSS_LENGTH / 2],
    ["Center Long Front Support", 0, ROTTERDAM_LIGHTING_TRUSSES.center.y / 2, LONG_TRUSS_Z - LONG_TRUSS_LENGTH / 2],
    ["Center Long Rear Support", 0, ROTTERDAM_LIGHTING_TRUSSES.center.y / 2, LONG_TRUSS_Z + LONG_TRUSS_LENGTH / 2],
  ];

  for (const [name, x, y, z] of supports) {
    objects.push(blueprint(name, "truss", vec3(x, y, z), vec3(0.5, y * 2, 0.5)));
  }

  const motors: Array<[string, number, number]> = [
    ["Center Hang Motor FL", -6.4, 1.4],
    ["Center Hang Motor FR", 6.4, 1.4],
    ["Center Hang Motor RL", -6.4, 8.6],
    ["Center Hang Motor RR", 6.4, 8.6],
  ];
  for (const [name, x, z] of motors) {
    const top = ROTTERDAM_HALL_HEIGHT - 0.2;
    const bottom = 16.95;
    objects.push(
      blueprint(
        name,
        "prop",
        vec3(x, (top + bottom) / 2, z),
        vec3(0.06, top - bottom, 0.06),
      ),
    );
  }
}

function addHugeStage(objects: StageBlueprint[]): void {
  objects.push(
    blueprint(
      "Main Stage Deck",
      "deck",
      vec3(0, ROTTERDAM_STAGE_TOP / 2, ROTTERDAM_STAGE_Z),
      vec3(ROTTERDAM_STAGE_WIDTH, ROTTERDAM_STAGE_TOP, ROTTERDAM_STAGE_DEPTH),
    ),
    blueprint(
      "Stage LED Wall",
      "led-wall",
      vec3(0, 11.1, STAGE_REAR_Z - 0.35),
      vec3(28.5, 14.4, 0.42),
    ),
    blueprint(
      "Left Stage Screen",
      "side-screen",
      vec3(-17.4, 9.1, STAGE_REAR_Z - 0.55),
      vec3(3.8, 10.4, 0.32),
    ),
    blueprint(
      "Right Stage Screen",
      "side-screen",
      vec3(17.4, 9.1, STAGE_REAR_Z - 0.55),
      vec3(3.8, 10.4, 0.32),
    ),
    blueprint(
      "DJ Booth",
      "dj-platform",
      vec3(0, ROTTERDAM_STAGE_TOP + 0.42, ROTTERDAM_STAGE_Z - 2.6),
      vec3(6.4, 0.84, 3.1),
    ),
    blueprint(
      "Left Stage Tower",
      "tower",
      vec3(-STAGE_HALF_W + 0.8, 8.5, ROTTERDAM_STAGE_Z),
      vec3(1.3, 17.0, 1.3),
    ),
    blueprint(
      "Right Stage Tower",
      "tower",
      vec3(STAGE_HALF_W - 0.8, 8.5, ROTTERDAM_STAGE_Z),
      vec3(1.3, 17.0, 1.3),
    ),
    blueprint(
      "Left Sub Stack",
      "pa-wing",
      vec3(-23.4, 1.7, STAGE_FRONT_Z + 1.6),
      vec3(3.2, 3.4, 2.6),
    ),
    blueprint(
      "Right Sub Stack",
      "pa-wing",
      vec3(23.4, 1.7, STAGE_FRONT_Z + 1.6),
      vec3(3.2, 3.4, 2.6),
    ),
    blueprint(
      "Left DJ Monitor",
      "prop",
      vec3(-2.35, ROTTERDAM_STAGE_TOP + 0.22, ROTTERDAM_STAGE_Z - 4.05),
      vec3(0.72, 0.44, 0.56),
    ),
    blueprint(
      "Right DJ Monitor",
      "prop",
      vec3(2.35, ROTTERDAM_STAGE_TOP + 0.22, ROTTERDAM_STAGE_Z - 4.05),
      vec3(0.72, 0.44, 0.56),
    ),
    blueprint(
      "Left Stage Stair",
      "ground-element",
      vec3(-18.6, ROTTERDAM_STAGE_TOP / 2, STAGE_REAR_Z - 1.6),
      vec3(2.2, ROTTERDAM_STAGE_TOP, 2.8),
    ),
    blueprint(
      "Right Stage Stair",
      "ground-element",
      vec3(18.6, ROTTERDAM_STAGE_TOP / 2, STAGE_REAR_Z - 1.6),
      vec3(2.2, ROTTERDAM_STAGE_TOP, 2.8),
    ),
    ...festivalCrowdControl({
      stageFrontZ: STAGE_FRONT_Z,
      stageHalfWidth: STAGE_HALF_W,
      stageRearZ: STAGE_REAR_Z,
      personX: 3.6,
      personZ: STAGE_FRONT_Z - 8.6,
    }),
  );
}

function addHangingSpeakers(objects: StageBlueprint[]): void {
  const hangs: Array<[string, number, number, number, number]> = [
    ["Left Main Hang Array", -18.8, 12.45, 21.6, 7.6],
    ["Right Main Hang Array", 18.8, 12.45, 21.6, 7.6],
    ["Left Delay Hang Array", -18.2, 13.35, 2.2, 6.6],
    ["Right Delay Hang Array", 18.2, 13.35, 2.2, 6.6],
    ["Left Rear Hang Array", -15.6, 13.85, -22.4, 6.2],
    ["Right Rear Hang Array", 15.6, 13.85, -22.4, 6.2],
  ];

  for (const [name, x, y, z, height] of hangs) {
    objects.push(
      blueprint(name, "pa-wing", vec3(x, y, z), vec3(1.55, height, 1.35)),
    );
    const arrayTop = y + height / 2;
    const cableTop = ROTTERDAM_HALL_HEIGHT - 0.35;
    objects.push(
      blueprint(
        `${name} Cable`,
        "prop",
        vec3(x, (cableTop + arrayTop) / 2, z),
        vec3(0.05, cableTop - arrayTop, 0.05),
      ),
    );
  }
}

function addSideCatwalksAndDressing(objects: StageBlueprint[]): void {
  objects.push(
    blueprint(
      "Left Side Catwalk",
      "prop",
      vec3(-32.4, 9.35, -2),
      vec3(5.4, 0.28, 52),
    ),
    blueprint(
      "Right Side Catwalk",
      "prop",
      vec3(32.4, 9.35, -2),
      vec3(5.4, 0.28, 52),
    ),
    blueprint(
      "Left Catwalk Rail",
      "prop",
      vec3(-29.6, 10.05, -2),
      vec3(0.08, 1.15, 52),
    ),
    blueprint(
      "Right Catwalk Rail",
      "prop",
      vec3(29.6, 10.05, -2),
      vec3(0.08, 1.15, 52),
    ),
    blueprint(
      "Left Catwalk Stair",
      "ground-element",
      vec3(-32.2, 4.7, -31.6),
      vec3(2.3, 9.4, 7.2),
    ),
    blueprint(
      "Right Catwalk Stair",
      "ground-element",
      vec3(32.2, 4.7, 27.4),
      vec3(2.3, 9.4, 7.2),
    ),
    blueprint("Hall Cable Ramp", "prop", vec3(0, 0.08, STAGE_FRONT_Z - 1.4), vec3(12.4, 0.08, 0.58)),
  );

  [-24, -12, 0, 12, 22].forEach((z, index) => {
    objects.push(
      blueprint(
        `Left Catwalk Post ${index + 1}`,
        "prop",
        vec3(-34.4, 4.67, z),
        vec3(0.28, 9.34, 0.28),
      ),
      blueprint(
        `Right Catwalk Post ${index + 1}`,
        "prop",
        vec3(34.4, 4.67, z),
        vec3(0.28, 9.34, 0.28),
      ),
    );
  });
}

export const ROTTERDAM_DOCK_BLUEPRINT: StageBlueprint[] = (() => {
  const objects: StageBlueprint[] = [];
  addHallShell(objects);
  addColumnsAndRoof(objects);
  addLightingRig(objects);
  addHugeStage(objects);
  addHangingSpeakers(objects);
  addSideCatwalksAndDressing(objects);
  return objects;
})();

export function createRotterdamDock(): Stage {
  return {
    id: createId("stage"),
    name: "Rotterdam Dock Hall",
    templateId: ROTTERDAM_DOCK_TEMPLATE_ID,
    objects: ROTTERDAM_DOCK_BLUEPRINT.map(createStageObject),
  };
}
