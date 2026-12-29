import { createId } from "@/core/ids";
import { roundTo, vec3 } from "@/core/math";
import { aimMovingHeadAt } from "@/lighting/aim";
import { boothAimTarget } from "@/lighting/boothAim";
import { blinderMountY } from "@/lighting/fixtureScale";
import {
  createInitialGroups,
  getGroupByName,
  groupNameForFixture,
} from "@/lighting/groups";
import {
  hangYUnderTruss,
  spreadRange,
  spreadX,
  type TemplatePlacement,
} from "@/lighting/placement";
import {
  createDefaultFixtureState,
  getProfileByType,
} from "@/lighting/profiles";
import {
  createRotterdamPlacements,
  ROTTERDAM_FIXTURE_INVENTORY,
} from "@/lighting/rotterdamPlacements";
import type { Fixture, FixtureGroup, FixtureType } from "@/lighting/types";
import {
  createWarehousePlacements,
  WAREHOUSE_FIXTURE_INVENTORY,
} from "@/lighting/warehousePlacements";
import {
  EDM_FRONT_TRUSS_Z,
  EDM_LIGHTING_TRUSSES,
  EDM_MAINSTAGE_TEMPLATE_ID,
  EDM_REAR_TRUSS_Z,
  EDM_TOWER_X,
} from "@/stage/edmMainstage";
import { ROTTERDAM_DOCK_TEMPLATE_ID } from "@/stage/rotterdamDock";
import { WAREHOUSE_RAVE_TEMPLATE_ID } from "@/stage/warehouseRave";

export { hangYUnderTruss };
export type { TemplatePlacement };

export const FIXTURE_INVENTORY: ReadonlyArray<{
  type: FixtureType;
  quantity: number;
}> = [
  { type: "moving-head-beam", quantity: 34 },
  { type: "moving-head-spot", quantity: 4 },
  { type: "moving-head-wash", quantity: 18 },
  { type: "led-bar", quantity: 20 },
  { type: "laser", quantity: 6 },
  { type: "blinder", quantity: 8 },
  { type: "strobe", quantity: 8 },
];

export const TOTAL_FIXTURE_COUNT = FIXTURE_INVENTORY.reduce(
  (sum, entry) => sum + entry.quantity,
  0,
);

const REAR_TRUSS = EDM_LIGHTING_TRUSSES.rear;
const FRONT_TRUSS = EDM_LIGHTING_TRUSSES.front;
const LEFT_TOWER_INNER_X = -(EDM_TOWER_X - 1.55);
const RIGHT_TOWER_INNER_X = EDM_TOWER_X - 1.55;

export function createTemplatePlacements(
  templateId: string = EDM_MAINSTAGE_TEMPLATE_ID,
): TemplatePlacement[] {
  if (templateId === WAREHOUSE_RAVE_TEMPLATE_ID) {
    return createWarehousePlacements();
  }
  if (templateId === ROTTERDAM_DOCK_TEMPLATE_ID) {
    return createRotterdamPlacements();
  }

  const placements: TemplatePlacement[] = [];
  const rearHangY = hangYUnderTruss(REAR_TRUSS.y);
  const frontHangY = hangYUnderTruss(FRONT_TRUSS.y);
  const midHangY = hangYUnderTruss(EDM_LIGHTING_TRUSSES.mid.y);
  const danceHangY = hangYUnderTruss(EDM_LIGHTING_TRUSSES.dancefloor.y);
  const delayHangY = hangYUnderTruss(EDM_LIGHTING_TRUSSES.delay.y);
  const frontRoofY = hangYUnderTruss(EDM_LIGHTING_TRUSSES.frontRoof.y);
  const rearRoofY = hangYUnderTruss(EDM_LIGHTING_TRUSSES.rearRoof.y);
  const leftCrowdY = hangYUnderTruss(EDM_LIGHTING_TRUSSES.leftCrowd.y);
  const rightCrowdY = hangYUnderTruss(EDM_LIGHTING_TRUSSES.rightCrowd.y);

  spreadX(4, 18).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam R${index + 1}`,
      position: vec3(x, rearHangY, REAR_TRUSS.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(6, 22).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Mid ${index + 1}`,
      position: vec3(x, midHangY, EDM_LIGHTING_TRUSSES.mid.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(6, 24).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam D${index + 1}`,
      position: vec3(x, danceHangY, EDM_LIGHTING_TRUSSES.dancefloor.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(4, 20).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam B${index + 1}`,
      position: vec3(x, delayHangY, EDM_LIGHTING_TRUSSES.delay.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(4, 20).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Roof ${index + 1}`,
      position: vec3(x, frontRoofY, EDM_LIGHTING_TRUSSES.frontRoof.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(4, 18).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Upper ${index + 1}`,
      position: vec3(
        x,
        hangYUnderTruss(EDM_LIGHTING_TRUSSES.upper.y),
        EDM_LIGHTING_TRUSSES.upper.z,
      ),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadRange(3, -28, -12).forEach((z, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Side L${index + 1}`,
      position: vec3(EDM_LIGHTING_TRUSSES.leftCrowd.x, leftCrowdY, z),
      rotation: vec3(0, 90, 0),
    });
    placements.push({
      type: "moving-head-beam",
      name: `Beam Side R${index + 1}`,
      position: vec3(EDM_LIGHTING_TRUSSES.rightCrowd.x, rightCrowdY, z),
      rotation: vec3(0, -90, 0),
    });
  });

  spreadX(4, 16).forEach((x, index) => {
    placements.push({
      type: "moving-head-spot",
      name: `Spot F${index + 1}`,
      position: vec3(x, frontHangY, FRONT_TRUSS.z),
      rotation: vec3(0, 0, 0),
    });
  });

  for (let index = 0; index < 4; index += 1) {
    placements.push({
      type: "moving-head-wash",
      name: `Wash L${index + 1}`,
      position: vec3(LEFT_TOWER_INNER_X, 9.6 + index * 1.15, 1.8),
      rotation: vec3(0, 90, 0),
    });
  }

  for (let index = 0; index < 4; index += 1) {
    placements.push({
      type: "moving-head-wash",
      name: `Wash R${index + 1}`,
      position: vec3(RIGHT_TOWER_INNER_X, 9.6 + index * 1.15, 1.8),
      rotation: vec3(0, -90, 0),
    });
  }

  placements.push(
    {
      type: "moving-head-wash",
      name: "Wash Crowd L",
      position: vec3(-15.4, danceHangY, EDM_LIGHTING_TRUSSES.dancefloor.z),
      rotation: vec3(0, 90, 0),
    },
    {
      type: "moving-head-wash",
      name: "Wash Crowd R",
      position: vec3(15.4, danceHangY, EDM_LIGHTING_TRUSSES.dancefloor.z),
      rotation: vec3(0, -90, 0),
    },
    {
      type: "moving-head-wash",
      name: "Wash Roof L",
      position: vec3(-10.4, rearRoofY, EDM_LIGHTING_TRUSSES.rearRoof.z),
      rotation: vec3(0, 180, 0),
    },
    {
      type: "moving-head-wash",
      name: "Wash Roof R",
      position: vec3(10.4, rearRoofY, EDM_LIGHTING_TRUSSES.rearRoof.z),
      rotation: vec3(0, 180, 0),
    },
    ...spreadRange(2, EDM_FRONT_TRUSS_Z + 1.4, EDM_REAR_TRUSS_Z - 1.4).flatMap(
      (z, index) => [
        {
          type: "moving-head-wash" as const,
          name: `Wash Rail L${index + 1}`,
          position: vec3(-EDM_TOWER_X, frontRoofY, z),
          rotation: vec3(0, 90, 0),
        },
        {
          type: "moving-head-wash" as const,
          name: `Wash Rail R${index + 1}`,
          position: vec3(EDM_TOWER_X, frontRoofY, z),
          rotation: vec3(0, -90, 0),
        },
      ],
    ),
    {
      type: "moving-head-wash",
      name: "Wash Mid L",
      position: vec3(-8.4, midHangY, EDM_LIGHTING_TRUSSES.mid.z),
      rotation: vec3(0, 180, 0),
    },
    {
      type: "moving-head-wash",
      name: "Wash Mid R",
      position: vec3(8.4, midHangY, EDM_LIGHTING_TRUSSES.mid.z),
      rotation: vec3(0, 180, 0),
    },
  );

  spreadX(6, 26).forEach((x, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar F${index + 1}`,
      position: vec3(x, 2.58, -9.15),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(2, 18).forEach((x, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar Delay ${index + 1}`,
      position: vec3(x, delayHangY + 0.08, EDM_LIGHTING_TRUSSES.delay.z),
      rotation: vec3(0, 180, 0),
    });
  });

  [-12.4, -10.2, 10.2, 12.4].forEach((x, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar T${index + 1}`,
      position: vec3(x, 9.4, 6.55),
      rotation: vec3(0, 180, 90),
    });
  });

  spreadX(4, 18).forEach((x, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar Mid ${index + 1}`,
      position: vec3(x, midHangY + 0.08, EDM_LIGHTING_TRUSSES.mid.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(4, 22).forEach((x, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar Roof ${index + 1}`,
      position: vec3(x, rearRoofY + 0.08, EDM_LIGHTING_TRUSSES.rearRoof.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(6, 24).forEach((x, index) => {
    placements.push({
      type: "blinder",
      name: `Blinder ${index + 1}`,
      position: vec3(x, blinderMountY(2.4), -9.2),
      rotation: vec3(18, 180, 0),
    });
  });

  [-12.4, 12.4].forEach((x, index) => {
    placements.push({
      type: "blinder",
      name: `Blinder Delay ${index + 1}`,
      position: vec3(x, delayHangY, EDM_LIGHTING_TRUSSES.delay.z),
      rotation: vec3(12, 180, 0),
    });
  });

  [
    vec3(-8.4, 12.8, 7.35),
    vec3(8.4, 12.8, 7.35),
    vec3(-2.4, 2.85, 3.4),
    vec3(2.4, 2.85, 3.4),
    vec3(-10.6, delayHangY, EDM_LIGHTING_TRUSSES.delay.z),
    vec3(10.6, delayHangY, EDM_LIGHTING_TRUSSES.delay.z),
    vec3(-6.2, midHangY, EDM_LIGHTING_TRUSSES.mid.z),
    vec3(6.2, midHangY, EDM_LIGHTING_TRUSSES.mid.z),
  ].forEach((position, index) => {
    placements.push({
      type: "strobe",
      name: `Strobe ${index + 1}`,
      position,
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(2, 10).forEach((x, index) => {
    placements.push({
      type: "laser",
      name: `Laser ${index + 1}`,
      position: vec3(
        x,
        hangYUnderTruss(EDM_LIGHTING_TRUSSES.rear.y),
        EDM_LIGHTING_TRUSSES.rear.z,
      ),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(2, 12).forEach((x, index) => {
    placements.push({
      type: "laser",
      name: `Laser Mid ${index + 1}`,
      position: vec3(x, midHangY, EDM_LIGHTING_TRUSSES.mid.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(2, 16).forEach((x, index) => {
    placements.push({
      type: "laser",
      name: `Laser Delay ${index + 1}`,
      position: vec3(x, delayHangY, EDM_LIGHTING_TRUSSES.delay.z),
      rotation: vec3(0, 180, 0),
    });
  });

  return placements;
}

export function templatePlacementByName(
  templateId: string = EDM_MAINSTAGE_TEMPLATE_ID,
): Map<string, TemplatePlacement> {
  return new Map(
    createTemplatePlacements(templateId).map((placement) => [
      placement.name,
      placement,
    ]),
  );
}

export function fixtureInventoryForTemplate(templateId: string) {
  if (templateId === WAREHOUSE_RAVE_TEMPLATE_ID) {
    return WAREHOUSE_FIXTURE_INVENTORY;
  }
  if (templateId === ROTTERDAM_DOCK_TEMPLATE_ID) {
    return ROTTERDAM_FIXTURE_INVENTORY;
  }
  return FIXTURE_INVENTORY;
}

export function expectedFixtureCount(templateId: string): number {
  return fixtureInventoryForTemplate(templateId).reduce(
    (sum, entry) => sum + entry.quantity,
    0,
  );
}

export interface InventoryResult {
  fixtures: Fixture[];
  groups: FixtureGroup[];
}

export function createInitialInventory(
  templateId: string = EDM_MAINSTAGE_TEMPLATE_ID,
): InventoryResult {
  const groups = createInitialGroups();
  const placements = createTemplatePlacements(templateId);
  const expectedCount = expectedFixtureCount(templateId);

  if (placements.length !== expectedCount) {
    throw new Error(
      `Fixture placement count ${placements.length} does not match inventory ${expectedCount}.`,
    );
  }

  const boothTarget = boothAimTarget(templateId);
  const fixtures = placements.map((placement) => {
    const profile = getProfileByType(placement.type);
    const group = getGroupByName(
      groups,
      groupNameForFixture(placement.type, placement.name),
    );
    const fixture = {
      id: createId("fx"),
      name: placement.name,
      type: placement.type,
      profileId: profile.id,
      position: {
        x: roundTo(placement.position.x, 3),
        y: roundTo(placement.position.y, 3),
        z: roundTo(placement.position.z, 3),
      },
      rotation: placement.rotation,
      groupId: group.id,
      state: createDefaultFixtureState(placement.type),
    } satisfies Fixture;

    if (fixture.type === "moving-head-spot") {
      const aim = aimMovingHeadAt(fixture, boothTarget);
      fixture.state.pan = aim.pan;
      fixture.state.tilt = aim.tilt;
    }

    return fixture;
  });

  return { fixtures, groups };
}
