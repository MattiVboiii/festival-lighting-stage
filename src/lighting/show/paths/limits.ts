import { clamp } from "@/core/math";
import { getProfileByType } from "@/lighting/profiles";
import type { Fixture } from "@/lighting/types";

export interface AimLimits {
  panMin: number;
  panMax: number;
  tiltMin: number;
  tiltMax: number;
}

export function aimLimitsForFixture(fixture: Fixture): AimLimits {
  const profile = getProfileByType(fixture.type);
  if (!profile.hasPanTilt) {
    return { panMin: 0, panMax: 0, tiltMin: 0, tiltMax: 0 };
  }
  const panHalf = Math.max(30, profile.panRange / 2);
  const tiltMax = Math.min(90, Math.max(40, profile.tiltRange / 3));
  return {
    panMin: -panHalf,
    panMax: panHalf,
    tiltMin: 0,
    tiltMax,
  };
}

export function clampAim(
  fixture: Fixture,
  pan: number,
  tilt: number,
): { pan: number; tilt: number } {
  const limits = aimLimitsForFixture(fixture);
  return {
    pan: clamp(pan, limits.panMin, limits.panMax),
    tilt: clamp(tilt, limits.tiltMin, limits.tiltMax),
  };
}

export function clampStateAim<T extends { pan: number; tilt: number }>(
  fixture: Fixture,
  state: T,
): T {
  if (
    fixture.type !== "moving-head-beam" &&
    fixture.type !== "moving-head-spot" &&
    fixture.type !== "moving-head-wash" &&
    fixture.type !== "laser"
  ) {
    return state;
  }
  const aimed = clampAim(fixture, state.pan, state.tilt);
  return { ...state, pan: aimed.pan, tilt: aimed.tilt };
}
