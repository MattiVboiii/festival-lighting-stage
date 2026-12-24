import { rgb } from "@/core/math";
import type { FixtureProfile, FixtureState, FixtureType } from "@/lighting/types";

export const FIXTURE_PROFILES: readonly FixtureProfile[] = [
  {
    id: "profile_beam",
    type: "moving-head-beam",
    name: "FLS Beam 230",
    manufacturer: "FLS",
    hasPanTilt: true,
    panRange: 540,
    tiltRange: 270,
    beamAngle: 4,
    defaultColor: rgb(0.35, 0.72, 1),
  },
  {
    id: "profile_spot",
    type: "moving-head-spot",
    name: "FLS Spot 480",
    manufacturer: "FLS",
    hasPanTilt: true,
    panRange: 540,
    tiltRange: 270,
    beamAngle: 16,
    defaultColor: rgb(1, 0.86, 0.45),
  },
  {
    id: "profile_wash",
    type: "moving-head-wash",
    name: "FLS Wash 760",
    manufacturer: "FLS",
    hasPanTilt: true,
    panRange: 540,
    tiltRange: 240,
    beamAngle: 38,
    defaultColor: rgb(0.95, 0.28, 0.72),
  },
  {
    id: "profile_led_bar",
    type: "led-bar",
    name: "FLS Pixel Bar 12",
    manufacturer: "FLS",
    hasPanTilt: false,
    panRange: 0,
    tiltRange: 0,
    beamAngle: 55,
    defaultColor: rgb(0.2, 0.85, 1),
  },
  {
    id: "profile_led_strip",
    type: "led-strip",
    name: "FLS Roof Strip 48",
    manufacturer: "FLS",
    hasPanTilt: false,
    panRange: 0,
    tiltRange: 0,
    beamAngle: 110,
    defaultColor: rgb(0.35, 0.75, 1),
  },
  {
    id: "profile_laser",
    type: "laser",
    name: "FLS Laser Array",
    manufacturer: "FLS",
    hasPanTilt: true,
    panRange: 360,
    tiltRange: 180,
    beamAngle: 2,
    defaultColor: rgb(0.2, 1, 0.45),
  },
  {
    id: "profile_blinder",
    type: "blinder",
    name: "FLS Blinder 4 Lite",
    manufacturer: "FLS",
    hasPanTilt: false,
    panRange: 0,
    tiltRange: 0,
    beamAngle: 70,
    defaultColor: rgb(1, 0.78, 0.42),
  },
  {
    id: "profile_strobe",
    type: "strobe",
    name: "FLS Strobe Atomic",
    manufacturer: "FLS",
    hasPanTilt: false,
    panRange: 0,
    tiltRange: 0,
    beamAngle: 90,
    defaultColor: rgb(1, 1, 1),
  },
] as const;

export function getProfileByType(type: FixtureType): FixtureProfile {
  const profile = FIXTURE_PROFILES.find((entry) => entry.type === type);
  if (!profile) {
    throw new Error(`No fixture profile registered for type "${type}".`);
  }
  return profile;
}

export function getProfileById(
  profiles: readonly FixtureProfile[],
  profileId: string,
): FixtureProfile | undefined {
  return profiles.find((profile) => profile.id === profileId);
}

export function createDefaultFixtureState(type: FixtureType): FixtureState {
  const profile = getProfileByType(type);
  const tilt = profile.hasPanTilt
    ? type === "moving-head-wash"
      ? 42
      : type === "laser"
        ? 18
        : 28
    : 0;

  return {
    pan: 0,
    tilt,
    dimmer: type === "strobe" ? 0.35 : type === "laser" ? 0.55 : 0.62,
    color: { ...profile.defaultColor },
    zoom: type === "moving-head-wash" || type === "laser" ? 0.7 : 0.35,
    focus: 0.5,
    strobe: 0,
    gobo: 0,
  };
}

export function fixtureTypeLabel(type: FixtureType): string {
  switch (type) {
    case "moving-head-beam":
      return "Moving Head Beam";
    case "moving-head-spot":
      return "Moving Head Spot";
    case "moving-head-wash":
      return "Moving Head Wash";
    case "led-bar":
      return "LED Bar";
    case "led-strip":
      return "LED Strip";
    case "laser":
      return "Laser";
    case "blinder":
      return "Blinder";
    case "strobe":
      return "Strobe";
  }
}
