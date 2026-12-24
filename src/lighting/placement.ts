import type { Vec3 } from "@/core/math";
import { roundTo } from "@/core/math";
import { MOVING_HEAD_CLAMP_HOOK_Y } from "@/lighting/movingHead";
import type { FixtureType } from "@/lighting/types";
import { TRUSS_SECTION } from "@/stage/edmMainstage";

export interface TemplatePlacement {
  type: FixtureType;
  name: string;
  position: Vec3;
  rotation: Vec3;
}

export function hangYUnderTruss(trussCenterY: number): number {
  return roundTo(
    trussCenterY - TRUSS_SECTION / 2 - MOVING_HEAD_CLAMP_HOOK_Y,
    3,
  );
}

export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

export function spreadX(count: number, width: number): number[] {
  if (count === 1) {
    return [0];
  }

  return Array.from({ length: count }, (_, index) =>
    lerp(-width / 2, width / 2, index / (count - 1)),
  );
}

export function spreadRange(count: number, start: number, end: number): number[] {
  if (count === 1) {
    return [(start + end) / 2];
  }

  return Array.from({ length: count }, (_, index) =>
    lerp(start, end, index / (count - 1)),
  );
}
