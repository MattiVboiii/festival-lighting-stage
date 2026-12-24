import { createId } from "@/core/ids";
import type { Vec3 } from "@/core/math";
import { roundTo, vec3 } from "@/core/math";
import {
  createInitialGroups,
  getGroupByName,
  groupNameForFixtureType,
} from "@/lighting/groups";
import {
  createDefaultFixtureState,
  getProfileByType,
} from "@/lighting/profiles";
import type { Fixture, FixtureGroup, FixtureType } from "@/lighting/types";

export const FIXTURE_INVENTORY: ReadonlyArray<{
  type: FixtureType;
  quantity: number;
}> = [
  { type: "moving-head-beam", quantity: 12 },
  { type: "moving-head-spot", quantity: 8 },
  { type: "moving-head-wash", quantity: 8 },
  { type: "led-bar", quantity: 12 },
  { type: "blinder", quantity: 8 },
  { type: "strobe", quantity: 4 },
];

export const TOTAL_FIXTURE_COUNT = FIXTURE_INVENTORY.reduce(
  (sum, entry) => sum + entry.quantity,
  0,
);

interface Placement {
  type: FixtureType;
  name: string;
  position: Vec3;
  rotation: Vec3;
}

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

function spreadX(count: number, width: number): number[] {
  if (count === 1) {
    return [0];
  }

  return Array.from({ length: count }, (_, index) =>
    lerp(-width / 2, width / 2, index / (count - 1)),
  );
}

function createPlacements(): Placement[] {
  const placements: Placement[] = [];

  spreadX(6, 20).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam R${index + 1}`,
      position: vec3(x, 12.55, 4.35),
      rotation: vec3(180, 0, 0),
    });
  });

  spreadX(6, 16).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam U${index + 1}`,
      position: vec3(x, 15.35, 0.4),
      rotation: vec3(180, 0, 0),
    });
  });

  spreadX(8, 22).forEach((x, index) => {
    placements.push({
      type: "moving-head-spot",
      name: `Spot F${index + 1}`,
      position: vec3(x, 11.55, -6.4),
      rotation: vec3(180, 0, 0),
    });
  });

  spreadX(4, 10).forEach((x, index) => {
    placements.push({
      type: "moving-head-wash",
      name: `Wash L${index + 1}`,
      position: vec3(-12.4, 8.4 + index * 1.15, 1.6),
      rotation: vec3(180, 90, 0),
    });
  });

  spreadX(4, 10).forEach((x, index) => {
    placements.push({
      type: "moving-head-wash",
      name: `Wash R${index + 1}`,
      position: vec3(12.4, 8.4 + index * 1.15, 1.6),
      rotation: vec3(180, -90, 0),
    });
  });

  spreadX(8, 24).forEach((x, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar F${index + 1}`,
      position: vec3(x, 2.18, -8.2),
      rotation: vec3(0, 0, 0),
    });
  });

  [-10.6, -8.8, 8.8, 10.6].forEach((x, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar T${index + 1}`,
      position: vec3(x, 6.4, 5.85),
      rotation: vec3(0, 0, 90),
    });
  });

  spreadX(8, 22).forEach((x, index) => {
    placements.push({
      type: "blinder",
      name: `Blinder ${index + 1}`,
      position: vec3(x, 3.15, -8.25),
      rotation: vec3(18, 180, 0),
    });
  });

  [
    vec3(-7.6, 12.4, 6.55),
    vec3(7.6, 12.4, 6.55),
    vec3(-2.4, 2.55, 3.4),
    vec3(2.4, 2.55, 3.4),
  ].forEach((position, index) => {
    placements.push({
      type: "strobe",
      name: `Strobe ${index + 1}`,
      position,
      rotation: vec3(0, 180, 0),
    });
  });

  return placements;
}

export interface InventoryResult {
  fixtures: Fixture[];
  groups: FixtureGroup[];
}

export function createInitialInventory(): InventoryResult {
  const groups = createInitialGroups();
  const placements = createPlacements();

  const expectedCount = TOTAL_FIXTURE_COUNT;
  if (placements.length !== expectedCount) {
    throw new Error(
      `Fixture placement count ${placements.length} does not match inventory ${expectedCount}.`,
    );
  }

  const fixtures = placements.map((placement) => {
    const profile = getProfileByType(placement.type);
    const group = getGroupByName(
      groups,
      groupNameForFixtureType(placement.type),
    );

    return {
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
  });

  return { fixtures, groups };
}
