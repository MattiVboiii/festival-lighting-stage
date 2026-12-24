import { roundTo, vec3 } from "@/core/math";
import {
  hangYUnderTruss,
  spreadRange,
  spreadX,
  type TemplatePlacement,
} from "@/lighting/placement";
import {
  WAREHOUSE_LIGHTING_TRUSSES,
  WAREHOUSE_PILLAR_X,
  WAREHOUSE_PILLAR_ZS,
} from "@/stage/warehouseRave";

export const WAREHOUSE_FIXTURE_INVENTORY = [
  { type: "moving-head-beam" as const, quantity: 16 },
  { type: "moving-head-spot" as const, quantity: 10 },
  { type: "moving-head-wash" as const, quantity: 10 },
  { type: "led-bar" as const, quantity: 20 },
  { type: "blinder" as const, quantity: 12 },
  { type: "strobe" as const, quantity: 8 },
];

export const WAREHOUSE_FIXTURE_COUNT = WAREHOUSE_FIXTURE_INVENTORY.reduce(
  (sum, entry) => sum + entry.quantity,
  0,
);

export function createWarehousePlacements(): TemplatePlacement[] {
  const placements: TemplatePlacement[] = [];
  const rear = WAREHOUSE_LIGHTING_TRUSSES.rear;
  const booth = WAREHOUSE_LIGHTING_TRUSSES.booth;
  const mid = WAREHOUSE_LIGHTING_TRUSSES.mid;
  const front = WAREHOUSE_LIGHTING_TRUSSES.front;
  const left = WAREHOUSE_LIGHTING_TRUSSES.left;
  const right = WAREHOUSE_LIGHTING_TRUSSES.right;
  const rearY = hangYUnderTruss(rear.y);
  const midY = hangYUnderTruss(mid.y);
  const frontY = hangYUnderTruss(front.y);
  const boothY = hangYUnderTruss(booth.y);
  const leftY = hangYUnderTruss(left.y);
  const rightY = hangYUnderTruss(right.y);

  spreadX(6, 24).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Rear ${index + 1}`,
      position: vec3(x, rearY, rear.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(5, 26).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Mid ${index + 1}`,
      position: vec3(x, midY, mid.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(5, 24).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Front ${index + 1}`,
      position: vec3(x, frontY, front.z),
      rotation: vec3(0, 0, 0),
    });
  });

  spreadX(10, 18).forEach((x, index) => {
    placements.push({
      type: "moving-head-spot",
      name: `Spot Booth ${index + 1}`,
      position: vec3(x, boothY, booth.z),
      rotation: vec3(0, 0, 0),
    });
  });

  [1, 2, 3, 4, 5].forEach((pillarIndex, index) => {
    const z = WAREHOUSE_PILLAR_ZS[pillarIndex] ?? 0;
    placements.push({
      type: "moving-head-wash",
      name: `Wash L${index + 1}`,
      position: vec3(-WAREHOUSE_PILLAR_X + 1.05, 8.6, z),
      rotation: vec3(0, 90, 0),
    });
    placements.push({
      type: "moving-head-wash",
      name: `Wash R${index + 1}`,
      position: vec3(WAREHOUSE_PILLAR_X - 1.05, 8.6, z),
      rotation: vec3(0, -90, 0),
    });
  });

  WAREHOUSE_PILLAR_ZS.forEach((z, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar Pillar L${index + 1}`,
      position: vec3(-WAREHOUSE_PILLAR_X + 0.82, 5.4, z),
      rotation: vec3(0, 90, 90),
    });
    placements.push({
      type: "led-bar",
      name: `Bar Pillar R${index + 1}`,
      position: vec3(WAREHOUSE_PILLAR_X - 0.82, 5.4, z),
      rotation: vec3(0, -90, 90),
    });
  });

  spreadRange(2, -18, 16).forEach((z, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar Long L${index + 1}`,
      position: vec3(left.x, leftY + 0.08, z),
      rotation: vec3(0, 90, 0),
    });
    placements.push({
      type: "led-bar",
      name: `Bar Long R${index + 1}`,
      position: vec3(right.x, rightY + 0.08, z),
      rotation: vec3(0, -90, 0),
    });
  });

  spreadX(8, 16).forEach((x, index) => {
    placements.push({
      type: "blinder",
      name: `Blinder Booth ${index + 1}`,
      position: vec3(x, 1.42, 15.35),
      rotation: vec3(18, 180, 0),
    });
  });

  [-12.4, -10.6, 10.6, 12.4].forEach((x, index) => {
    placements.push({
      type: "blinder",
      name: `Blinder Wing ${index + 1}`,
      position: vec3(x, 3.4, 21.6),
      rotation: vec3(8, x < 0 ? 150 : 210, 0),
    });
  });

  [
    vec3(-6.8, 12.2, 23.4),
    vec3(6.8, 12.2, 23.4),
    vec3(-13.6, 11.6, 1.4),
    vec3(13.6, 11.6, 1.4),
    vec3(-13.6, 11.4, -16.2),
    vec3(13.6, 11.4, -16.2),
    vec3(-4.2, 1.48, 16.4),
    vec3(4.2, 1.48, 16.4),
  ].forEach((position, index) => {
    placements.push({
      type: "strobe",
      name: `Strobe ${index + 1}`,
      position: vec3(
        roundTo(position.x, 3),
        roundTo(position.y, 3),
        roundTo(position.z, 3),
      ),
      rotation: vec3(0, 180, 0),
    });
  });

  return placements;
}
