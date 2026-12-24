import type { Rgb, Vec3 } from "@/core/math";

export type FixtureType =
  | "moving-head-beam"
  | "moving-head-spot"
  | "moving-head-wash"
  | "led-bar"
  | "led-strip"
  | "laser"
  | "blinder"
  | "strobe";

export interface FixtureProfile {
  id: string;
  type: FixtureType;
  name: string;
  manufacturer: string;
  hasPanTilt: boolean;
  panRange: number;
  tiltRange: number;
  beamAngle: number;
  defaultColor: Rgb;
}

export interface FixtureState {
  pan: number;
  tilt: number;
  dimmer: number;
  color: Rgb;
  zoom: number;
  focus: number;
  strobe: number;
  gobo: number;
}

export interface Fixture {
  id: string;
  name: string;
  type: FixtureType;
  profileId: string;
  position: Vec3;
  rotation: Vec3;
  groupId: string | null;
  state: FixtureState;
}

export interface FixtureGroup {
  id: string;
  name: string;
  visible: boolean;
  color: string;
}
