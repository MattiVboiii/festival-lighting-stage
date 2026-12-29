import { roundTo, vec3 } from "@/core/math";
import { blinderMountY } from "@/lighting/fixtureScale";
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
  WAREHOUSE_STAGE_FRONT_Z,
  WAREHOUSE_STAGE_TOP,
} from "@/stage/warehouseRave";

export const WAREHOUSE_FIXTURE_INVENTORY = [
  { type: "moving-head-beam" as const, quantity: 30 },
  { type: "moving-head-spot" as const, quantity: 4 },
  { type: "moving-head-wash" as const, quantity: 21 },
  { type: "led-bar" as const, quantity: 30 },
  { type: "laser" as const, quantity: 8 },
  { type: "blinder" as const, quantity: 12 },
  { type: "strobe" as const, quantity: 8 },
];

export const WAREHOUSE_FIXTURE_COUNT = WAREHOUSE_FIXTURE_INVENTORY.reduce(
  (sum, entry) => sum + entry.quantity,
  0,
);

const SPEAKER_FRONT_Z = 19.05;
const SIDE_FIXTURE_Y = 10.4;

export function createWarehousePlacements(): TemplatePlacement[] {
  const placements: TemplatePlacement[] = [];
  const rear = WAREHOUSE_LIGHTING_TRUSSES.rear;
  const booth = WAREHOUSE_LIGHTING_TRUSSES.booth;
  const mid = WAREHOUSE_LIGHTING_TRUSSES.mid;
  const front = WAREHOUSE_LIGHTING_TRUSSES.front;
  const delay = WAREHOUSE_LIGHTING_TRUSSES.delay;
  const left = WAREHOUSE_LIGHTING_TRUSSES.left;
  const right = WAREHOUSE_LIGHTING_TRUSSES.right;
  const center = WAREHOUSE_LIGHTING_TRUSSES.center;
  const boothCircle = WAREHOUSE_LIGHTING_TRUSSES.boothCircle;
  const rearY = hangYUnderTruss(rear.y);
  const midY = hangYUnderTruss(mid.y);
  const frontY = hangYUnderTruss(front.y);
  const delayY = hangYUnderTruss(delay.y);
  const boothY = hangYUnderTruss(booth.y);
  const leftY = hangYUnderTruss(left.y);
  const rightY = hangYUnderTruss(right.y);
  const centerY = hangYUnderTruss(center.y);

  spreadX(4, 20).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Rear ${index + 1}`,
      position: vec3(x, rearY, rear.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(6, 26).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Mid ${index + 1}`,
      position: vec3(x, midY, mid.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(4, 24).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Front ${index + 1}`,
      position: vec3(x, frontY, front.z),
      rotation: vec3(0, 0, 0),
    });
  });

  spreadX(4, 22).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Delay ${index + 1}`,
      position: vec3(x, delayY, delay.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadRange(6, -20, 18).forEach((z, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Center ${index + 1}`,
      position: vec3(0, centerY, z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadRange(3, -16, 12).forEach((z, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Long L${index + 1}`,
      position: vec3(left.x, leftY, z),
      rotation: vec3(0, 90, 0),
    });
    placements.push({
      type: "moving-head-beam",
      name: `Beam Long R${index + 1}`,
      position: vec3(right.x, rightY, z),
      rotation: vec3(0, -90, 0),
    });
  });

  spreadX(4, 12).forEach((x, index) => {
    placements.push({
      type: "moving-head-spot",
      name: `Spot Booth ${index + 1}`,
      position: vec3(x, boothY, booth.z),
      rotation: vec3(0, 0, 0),
    });
  });

  [0, 1, 2, 3, 4, 5].forEach((pillarIndex, index) => {
    const z = WAREHOUSE_PILLAR_ZS[pillarIndex] ?? 0;
    placements.push({
      type: "moving-head-wash",
      name: `Wash L${index + 1}`,
      position: vec3(-WAREHOUSE_PILLAR_X + 1.05, SIDE_FIXTURE_Y, z),
      rotation: vec3(0, 90, 0),
    });
    placements.push({
      type: "moving-head-wash",
      name: `Wash R${index + 1}`,
      position: vec3(WAREHOUSE_PILLAR_X - 1.05, SIDE_FIXTURE_Y, z),
      rotation: vec3(0, -90, 0),
    });
  });

  spreadRange(3, -14, 10).forEach((z, index) => {
    placements.push({
      type: "moving-head-wash",
      name: `Wash Center ${index + 1}`,
      position: vec3(0, centerY, z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadRange(3, -12, 8).forEach((z, index) => {
    placements.push({
      type: "moving-head-wash",
      name: `Wash Long L${index + 1}`,
      position: vec3(left.x, leftY, z),
      rotation: vec3(0, 90, 0),
    });
    placements.push({
      type: "moving-head-wash",
      name: `Wash Long R${index + 1}`,
      position: vec3(right.x, rightY, z),
      rotation: vec3(0, -90, 0),
    });
  });

  WAREHOUSE_PILLAR_ZS.forEach((z, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar Pillar L${index + 1}`,
      position: vec3(-WAREHOUSE_PILLAR_X + 0.62, 9.2, z),
      rotation: vec3(0, 90, 90),
    });
    placements.push({
      type: "led-bar",
      name: `Bar Pillar R${index + 1}`,
      position: vec3(WAREHOUSE_PILLAR_X - 0.62, 9.2, z),
      rotation: vec3(0, -90, 90),
    });
  });

  spreadRange(3, -18, 16).forEach((z, index) => {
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

  spreadRange(4, -16, 14).forEach((z, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar Center ${index + 1}`,
      position: vec3(0, centerY + 0.08, z),
      rotation: vec3(0, 0, 0),
    });
  });

  spreadX(4, 5.6).forEach((x, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar Circle ${index + 1}`,
      position: vec3(x, hangYUnderTruss(boothCircle.y) + 0.08, boothCircle.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(4, 10).forEach((x, index) => {
    placements.push({
      type: "laser",
      name: `Laser Booth ${index + 1}`,
      position: vec3(x, boothY, booth.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(4, 16).forEach((x, index) => {
    placements.push({
      type: "laser",
      name: `Laser Mid ${index + 1}`,
      position: vec3(x, midY, mid.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(8, 16).forEach((x, index) => {
    placements.push({
      type: "blinder",
      name: `Blinder Booth ${index + 1}`,
      position: vec3(
        x,
        blinderMountY(WAREHOUSE_STAGE_TOP),
        WAREHOUSE_STAGE_FRONT_Z + 0.18,
      ),
      rotation: vec3(12, 180, 0),
    });
  });

  [-10.4, -10.4, 10.4, 10.4].forEach((x, index) => {
    placements.push({
      type: "blinder",
      name: `Blinder Wing ${index + 1}`,
      position: vec3(x, 4.6 + (index % 2) * 1.15, SPEAKER_FRONT_Z),
      rotation: vec3(6, 180, 0),
    });
  });

  [
    vec3(-10.5, rearY, rear.z),
    vec3(10.5, rearY, rear.z),
    vec3(-13.2, midY, mid.z),
    vec3(13.2, midY, mid.z),
    vec3(-12.4, delayY, delay.z),
    vec3(12.4, delayY, delay.z),
    vec3(-3.4, blinderMountY(WAREHOUSE_STAGE_TOP), WAREHOUSE_STAGE_FRONT_Z + 0.55),
    vec3(3.4, blinderMountY(WAREHOUSE_STAGE_TOP), WAREHOUSE_STAGE_FRONT_Z + 0.55),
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
