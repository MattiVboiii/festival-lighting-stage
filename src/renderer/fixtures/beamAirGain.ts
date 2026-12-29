import type { FixtureType } from "@/lighting/types";

const REF_HALF_ANGLE_RAD = (12.5 * Math.PI) / 180;

/**
 * Solid-angle air gain: narrow beams stay bright in haze, wide cones fade out.
 * (tan(12.5°) / tan(halfAngle))^1.5 clamped to [0.25, 4.0].
 */
export function beamSolidAngleAirGain(beamAngleDegrees: number): number {
  const halfAngle = (beamAngleDegrees * Math.PI) / 360;
  const tanHalf = Math.tan(Math.max(halfAngle, 0.008));
  const raw = (Math.tan(REF_HALF_ANGLE_RAD) / tanHalf) ** 1.5;
  return Math.min(4, Math.max(0.25, raw));
}

/** Per-type multiplier on volumetric air (not surface pools or accent lights). */
export function beamAirTypeScale(type: FixtureType): number {
  switch (type) {
    case "moving-head-beam":
      return 1;
    case "moving-head-spot":
      return 0.82;
    case "moving-head-wash":
      return 0.07;
    case "laser":
      return 0.38;
    case "blinder":
    case "led-bar":
    case "led-strip":
    case "strobe":
      return 0;
  }
}

export function combinedBeamAirGain(
  type: FixtureType,
  beamAngleDegrees: number,
): number {
  const typeScale = beamAirTypeScale(type);
  if (typeScale <= 0) {
    return 0;
  }
  return beamSolidAngleAirGain(beamAngleDegrees) * typeScale;
}