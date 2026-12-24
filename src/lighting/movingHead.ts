import type { FixtureType } from "@/lighting/types";

export const MOVING_HEAD_CLAMP_HOOK_Y = 0.3;
export const MOVING_HEAD_TILT_PIVOT_Y = -0.34;
export const MOVING_HEAD_IRIS_OFFSET_FACTOR = 0.64;

export function movingHeadMetrics(type: FixtureType): {
  headRadius: number;
  headLength: number;
  lensRadius: number;
} {
  if (type === "moving-head-wash") {
    return { headRadius: 0.2, headLength: 0.34, lensRadius: 0.155 };
  }
  if (type === "moving-head-spot") {
    return { headRadius: 0.145, headLength: 0.4, lensRadius: 0.1 };
  }
  return { headRadius: 0.12, headLength: 0.46, lensRadius: 0.072 };
}

export function movingHeadIrisOffset(type: FixtureType): number {
  return movingHeadMetrics(type).headLength * MOVING_HEAD_IRIS_OFFSET_FACTOR;
}
