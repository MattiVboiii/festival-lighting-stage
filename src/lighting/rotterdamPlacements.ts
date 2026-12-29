import { roundTo, vec3 } from "@/core/math";
import { blinderMountY, verticalStripCenterY } from "@/lighting/fixtureScale";
import {
  hangYUnderTruss,
  spreadRange,
  spreadX,
  type TemplatePlacement,
} from "@/lighting/placement";
import {
  ROTTERDAM_LIGHTING_TRUSSES,
  ROTTERDAM_STAGE_DEPTH,
  ROTTERDAM_STAGE_TOP,
  ROTTERDAM_STAGE_Z,
  ROTTERDAM_WALL_FIXTURE_X,
} from "@/stage/rotterdamDock";

export const ROTTERDAM_FIXTURE_INVENTORY = [
  { type: "moving-head-beam" as const, quantity: 44 },
  { type: "moving-head-spot" as const, quantity: 4 },
  { type: "moving-head-wash" as const, quantity: 18 },
  { type: "led-bar" as const, quantity: 34 },
  { type: "led-strip" as const, quantity: 12 },
  { type: "laser" as const, quantity: 8 },
  { type: "blinder" as const, quantity: 12 },
  { type: "strobe" as const, quantity: 8 },
];

export const ROTTERDAM_FIXTURE_COUNT = ROTTERDAM_FIXTURE_INVENTORY.reduce(
  (sum, entry) => sum + entry.quantity,
  0,
);

const STAGE_FRONT_Z = ROTTERDAM_STAGE_Z - ROTTERDAM_STAGE_DEPTH / 2;
const WALL_STRIP_ZS = [-28, -10, 8] as const;
const ROOF_SPINE_XS = [-18, 0, 18] as const;
const ROOF_PORTAL_ZS = [-36, -18, 0, 18, 34] as const;
const LOW_STRIP_BOTTOM_Y = 8.4;
const HIGH_STRIP_BOTTOM_Y = 15.2;

export function createRotterdamPlacements(): TemplatePlacement[] {
  const placements: TemplatePlacement[] = [];
  const stageRear = ROTTERDAM_LIGHTING_TRUSSES.stageRear;
  const stageFront = ROTTERDAM_LIGHTING_TRUSSES.stageFront;
  const hallMid = ROTTERDAM_LIGHTING_TRUSSES.hallMid;
  const hallFront = ROTTERDAM_LIGHTING_TRUSSES.hallFront;
  const hallRear = ROTTERDAM_LIGHTING_TRUSSES.hallRear;
  const left = ROTTERDAM_LIGHTING_TRUSSES.left;
  const right = ROTTERDAM_LIGHTING_TRUSSES.right;
  const center = ROTTERDAM_LIGHTING_TRUSSES.center;
  const centerHang = ROTTERDAM_LIGHTING_TRUSSES.centerHang;
  const stageRearY = hangYUnderTruss(stageRear.y);
  const stageFrontY = hangYUnderTruss(stageFront.y);
  const hallMidY = hangYUnderTruss(hallMid.y);
  const hallFrontY = hangYUnderTruss(hallFront.y);
  const hallRearY = hangYUnderTruss(hallRear.y);
  const leftY = hangYUnderTruss(left.y);
  const rightY = hangYUnderTruss(right.y);
  const centerY = hangYUnderTruss(center.y);
  const hangY = hangYUnderTruss(centerHang.y);
  const spineY = hangYUnderTruss(ROTTERDAM_LIGHTING_TRUSSES.roofSpine.y);
  const portalY = hangYUnderTruss(ROTTERDAM_LIGHTING_TRUSSES.roofPortal.y);

  spreadX(4, 22).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Stage ${index + 1}`,
      position: vec3(x, stageRearY, stageRear.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(6, 26).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Hall Mid ${index + 1}`,
      position: vec3(x, hallMidY, hallMid.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(4, 24).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Hall Front ${index + 1}`,
      position: vec3(x, hallFrontY, hallFront.z),
      rotation: vec3(0, 0, 0),
    });
  });

  spreadX(4, 22).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Hall Rear ${index + 1}`,
      position: vec3(x, hallRearY, hallRear.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadRange(6, -26, 20).forEach((z, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Center ${index + 1}`,
      position: vec3(0, centerY, z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(4, 10).forEach((x, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Hang ${index + 1}`,
      position: vec3(x, hangY, index < 2 ? 1.4 : 8.6),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadRange(3, -22, 16).forEach((z, index) => {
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

  spreadRange(4, -30, 22).forEach((z, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Spine C${index + 1}`,
      position: vec3(0, spineY, z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadRange(3, -26, 18).forEach((z, index) => {
    placements.push({
      type: "moving-head-beam",
      name: `Beam Spine L${index + 1}`,
      position: vec3(ROOF_SPINE_XS[0], spineY, z),
      rotation: vec3(0, 90, 0),
    });
    placements.push({
      type: "moving-head-beam",
      name: `Beam Spine R${index + 1}`,
      position: vec3(ROOF_SPINE_XS[2], spineY, z),
      rotation: vec3(0, -90, 0),
    });
  });

  spreadX(4, 16).forEach((x, index) => {
    placements.push({
      type: "moving-head-spot",
      name: `Spot Stage ${index + 1}`,
      position: vec3(x, stageFrontY, stageFront.z),
      rotation: vec3(0, 0, 0),
    });
  });

  [0, 1].forEach((row) => {
    placements.push({
      type: "moving-head-wash",
      name: `Wash Stage L${row + 1}`,
      position: vec3(-20.4, 10.6 + row * 2.4, ROTTERDAM_STAGE_Z - 1.4),
      rotation: vec3(0, 90, 0),
    });
    placements.push({
      type: "moving-head-wash",
      name: `Wash Stage R${row + 1}`,
      position: vec3(20.4, 10.6 + row * 2.4, ROTTERDAM_STAGE_Z - 1.4),
      rotation: vec3(0, -90, 0),
    });
  });

  [-26, -8, 10, 24].forEach((z, index) => {
    placements.push({
      type: "moving-head-wash",
      name: `Wash Wall L${index + 1}`,
      position: vec3(-ROTTERDAM_WALL_FIXTURE_X, 14.2, z),
      rotation: vec3(0, 90, 0),
    });
    placements.push({
      type: "moving-head-wash",
      name: `Wash Wall R${index + 1}`,
      position: vec3(ROTTERDAM_WALL_FIXTURE_X, 14.2, z),
      rotation: vec3(0, -90, 0),
    });
  });

  [-7, 7].forEach((x, index) => {
    placements.push({
      type: "moving-head-wash",
      name: `Wash Hang ${index + 1}`,
      position: vec3(x, hangY, 5.0),
      rotation: vec3(0, x < 0 ? 90 : -90, 0),
    });
  });

  spreadRange(4, -18, 12).forEach((z, index) => {
    placements.push({
      type: "moving-head-wash",
      name: `Wash Center ${index + 1}`,
      position: vec3(0, centerY, z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(6, 28).forEach((x, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar Stage ${index + 1}`,
      position: vec3(x, ROTTERDAM_STAGE_TOP + 0.22, STAGE_FRONT_Z + 0.18),
      rotation: vec3(0, 180, 0),
    });
  });

  [-22, -4, 14].forEach((z, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar Wall L${index + 1}`,
      position: vec3(-ROTTERDAM_WALL_FIXTURE_X, 12.4, z),
      rotation: vec3(0, 90, 90),
    });
    placements.push({
      type: "led-bar",
      name: `Bar Wall R${index + 1}`,
      position: vec3(ROTTERDAM_WALL_FIXTURE_X, 12.4, z),
      rotation: vec3(0, -90, 90),
    });
  });

  spreadRange(4, -22, 16).forEach((z, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar Ceiling L${index + 1}`,
      position: vec3(left.x, leftY + 0.08, z),
      rotation: vec3(0, 90, 0),
    });
    placements.push({
      type: "led-bar",
      name: `Bar Ceiling R${index + 1}`,
      position: vec3(right.x, rightY + 0.08, z),
      rotation: vec3(0, -90, 0),
    });
  });

  spreadRange(4, -20, 14).forEach((z, index) => {
    placements.push({
      type: "led-bar",
      name: `Bar Center ${index + 1}`,
      position: vec3(0, centerY + 0.08, z),
      rotation: vec3(0, 0, 0),
    });
  });

  ROOF_PORTAL_ZS.forEach((z, portalIndex) => {
    [-22.4, 22.4].forEach((x, sideIndex) => {
      placements.push({
        type: "led-bar",
        name: `Bar Portal ${portalIndex + 1}${sideIndex === 0 ? "L" : "R"}`,
        position: vec3(x, portalY + 0.08, z),
        rotation: vec3(0, 180, 0),
      });
    });
  });

  WALL_STRIP_ZS.forEach((z, index) => {
    placements.push({
      type: "led-strip",
      name: `Strip Wall Low L${index + 1}`,
      position: vec3(
        -ROTTERDAM_WALL_FIXTURE_X,
        verticalStripCenterY(LOW_STRIP_BOTTOM_Y),
        z,
      ),
      rotation: vec3(0, 0, 90),
    });
    placements.push({
      type: "led-strip",
      name: `Strip Wall High L${index + 1}`,
      position: vec3(
        -ROTTERDAM_WALL_FIXTURE_X,
        verticalStripCenterY(HIGH_STRIP_BOTTOM_Y),
        z,
      ),
      rotation: vec3(0, 0, 90),
    });
    placements.push({
      type: "led-strip",
      name: `Strip Wall Low R${index + 1}`,
      position: vec3(
        ROTTERDAM_WALL_FIXTURE_X,
        verticalStripCenterY(LOW_STRIP_BOTTOM_Y),
        z,
      ),
      rotation: vec3(0, 0, -90),
    });
    placements.push({
      type: "led-strip",
      name: `Strip Wall High R${index + 1}`,
      position: vec3(
        ROTTERDAM_WALL_FIXTURE_X,
        verticalStripCenterY(HIGH_STRIP_BOTTOM_Y),
        z,
      ),
      rotation: vec3(0, 0, -90),
    });
  });

  spreadX(2, 12).forEach((x, index) => {
    placements.push({
      type: "laser",
      name: `Laser Stage ${index + 1}`,
      position: vec3(x, stageRearY, stageRear.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(4, 18).forEach((x, index) => {
    placements.push({
      type: "laser",
      name: `Laser Hall ${index + 1}`,
      position: vec3(x, hallMidY, hallMid.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(2, 16).forEach((x, index) => {
    placements.push({
      type: "laser",
      name: `Laser Rear ${index + 1}`,
      position: vec3(x, hallRearY, hallRear.z),
      rotation: vec3(0, 180, 0),
    });
  });

  spreadX(8, 28).forEach((x, index) => {
    placements.push({
      type: "blinder",
      name: `Blinder Stage ${index + 1}`,
      position: vec3(
        x,
        blinderMountY(ROTTERDAM_STAGE_TOP),
        STAGE_FRONT_Z + 0.08,
      ),
      rotation: vec3(14, 180, 0),
    });
  });

  [-18.6, -18.6, 18.6, 18.6].forEach((x, index) => {
    placements.push({
      type: "blinder",
      name: `Blinder Wing ${index + 1}`,
      position: vec3(x, 6.4 + (index % 2) * 1.35, STAGE_FRONT_Z + 0.4),
      rotation: vec3(8, 180, 0),
    });
  });

  [
    vec3(-12.4, stageRearY, stageRear.z),
    vec3(12.4, stageRearY, stageRear.z),
    vec3(-14.8, hallMidY, hallMid.z),
    vec3(14.8, hallMidY, hallMid.z),
    vec3(-13.6, hallRearY, hallRear.z),
    vec3(13.6, hallRearY, hallRear.z),
    vec3(-4.2, blinderMountY(ROTTERDAM_STAGE_TOP), STAGE_FRONT_Z + 0.55),
    vec3(4.2, blinderMountY(ROTTERDAM_STAGE_TOP), STAGE_FRONT_Z + 0.55),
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
