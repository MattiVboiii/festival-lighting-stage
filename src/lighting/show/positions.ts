import type { Fixture } from "@/lighting/types";

export const POSITION_LOOKS = [
  "aerial",
  "fan",
  "cross",
  "audience",
  "floor",
  "center",
  "tunnel",
] as const;

export type PositionLook = (typeof POSITION_LOOKS)[number];

export function phaseForLook(look: PositionLook): number {
  const index = POSITION_LOOKS.indexOf(look);
  return (index < 0 ? 0 : index) / POSITION_LOOKS.length;
}

export function lookFromPhase(phase: number): PositionLook {
  const scaled = Math.round(phase * POSITION_LOOKS.length);
  const index = ((scaled % POSITION_LOOKS.length) + POSITION_LOOKS.length) %
    POSITION_LOOKS.length;
  return POSITION_LOOKS[index] ?? "fan";
}

function spread(index: number, count: number): number {
  if (count <= 1) {
    return 0;
  }
  return (index / (count - 1) - 0.5) * 2;
}

export function aimForPositionLook(
  look: PositionLook,
  fixture: Fixture,
  index: number,
  count: number,
  movementScale: number,
): { pan: number; tilt: number } {
  const offset = spread(index, count);
  const scale = Math.max(0.2, movementScale);
  const wash = fixture.type === "moving-head-wash";
  const laser = fixture.type === "laser";

  switch (look) {
    case "aerial":
      return {
        pan: offset * (wash ? 6 : 10) * scale,
        tilt: wash ? 16 : laser ? 6 : 8,
      };
    case "fan":
      return {
        pan: offset * (wash ? 28 : 58) * scale,
        tilt: wash ? 34 : 26 + Math.abs(offset) * 10,
      };
    case "cross":
      return {
        pan: (index < count / 2 ? 1 : -1) * (wash ? 22 : 44) * scale,
        tilt: wash ? 38 : 36,
      };
    case "audience":
      return {
        pan: offset * (wash ? 16 : 24) * scale,
        tilt: wash ? 46 : 50,
      };
    case "floor":
      return {
        pan: offset * (wash ? 10 : 14) * scale,
        tilt: wash ? 54 : 60,
      };
    case "center":
      return {
        pan: offset * 8 * scale,
        tilt: wash ? 40 : 32,
      };
    case "tunnel":
      return {
        pan: offset * (wash ? 4 : 6) * scale,
        tilt: wash ? 30 : 22,
      };
  }
}
