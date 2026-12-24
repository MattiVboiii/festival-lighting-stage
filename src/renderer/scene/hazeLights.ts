import { degreesToRadians } from "@/core/math";
import {
  MOVING_HEAD_TILT_PIVOT_Y,
  movingHeadIrisOffset,
} from "@/lighting/movingHead";
import { getProfileById } from "@/lighting/profiles";
import type { Fixture, FixtureProfile, FixtureState } from "@/lighting/types";
import { getLiveFixtureState } from "@/state/playbackStore";
import * as THREE from "three";

export const MAX_HAZE_LIGHTS = 24;

export interface HazeLightSample {
  position: THREE.Vector3;
  direction: THREE.Vector3;
  color: THREE.Color;
  intensity: number;
  cosOuter: number;
  cosInner: number;
}

const scratchRoot = new THREE.Object3D();
const scratchPan = new THREE.Object3D();
const scratchTilt = new THREE.Object3D();
const scratchBeam = new THREE.Object3D();
const localDirection = new THREE.Vector3(0, 1, 0);

scratchRoot.add(scratchPan);
scratchPan.add(scratchTilt);
scratchTilt.add(scratchBeam);

function resolveState(fixture: Fixture): FixtureState {
  return getLiveFixtureState(fixture.id) ?? fixture.state;
}

function isMovingHead(type: Fixture["type"]): boolean {
  return (
    type === "moving-head-beam" ||
    type === "moving-head-spot" ||
    type === "moving-head-wash"
  );
}

function createSample(): HazeLightSample {
  return {
    position: new THREE.Vector3(),
    direction: new THREE.Vector3(0, -1, 0),
    color: new THREE.Color(),
    intensity: 0,
    cosOuter: 0.9,
    cosInner: 0.96,
  };
}

export function createHazeLightSamples(): HazeLightSample[] {
  return Array.from({ length: MAX_HAZE_LIGHTS }, () => createSample());
}

function coneCosines(
  beamAngle: number,
  softness: number,
): { cosOuter: number; cosInner: number } {
  const outer = THREE.MathUtils.degToRad(beamAngle * (0.55 + softness * 0.35));
  const inner = outer * 0.42;
  return {
    cosOuter: Math.cos(outer),
    cosInner: Math.cos(inner),
  };
}

function writeMovingHeadSample(
  sample: HazeLightSample,
  fixture: Fixture,
  profile: FixtureProfile,
  state: FixtureState,
): void {
  scratchRoot.position.set(
    fixture.position.x,
    fixture.position.y,
    fixture.position.z,
  );
  scratchRoot.rotation.set(
    degreesToRadians(fixture.rotation.x),
    degreesToRadians(fixture.rotation.y),
    degreesToRadians(fixture.rotation.z),
  );
  scratchPan.rotation.set(0, degreesToRadians(state.pan), 0);
  scratchTilt.position.set(0, MOVING_HEAD_TILT_PIVOT_Y, 0);
  scratchTilt.rotation.set(degreesToRadians(state.tilt), 0, 0);
  scratchBeam.position.set(0, 0, movingHeadIrisOffset(fixture.type));
  scratchBeam.rotation.set(Math.PI / 2, 0, 0);
  scratchRoot.updateMatrixWorld(true);
  scratchBeam.getWorldPosition(sample.position);
  sample.direction
    .copy(localDirection)
    .transformDirection(scratchBeam.matrixWorld)
    .normalize();
  sample.color.setRGB(state.color.r, state.color.g, state.color.b);
  sample.intensity =
    state.dimmer * (fixture.type === "moving-head-beam" ? 1.35 : 1.05);
  const softness =
    fixture.type === "moving-head-wash"
      ? 1
      : fixture.type === "moving-head-spot"
        ? 0.45
        : 0.15;
  const cones = coneCosines(
    profile.beamAngle * (0.7 + state.zoom * 0.7),
    softness,
  );
  sample.cosOuter = cones.cosOuter;
  sample.cosInner = cones.cosInner;
}

function writeStaticSample(
  sample: HazeLightSample,
  fixture: Fixture,
  profile: FixtureProfile,
  state: FixtureState,
): void {
  scratchRoot.position.set(
    fixture.position.x,
    fixture.position.y,
    fixture.position.z,
  );
  scratchRoot.rotation.set(
    degreesToRadians(fixture.rotation.x),
    degreesToRadians(fixture.rotation.y),
    degreesToRadians(fixture.rotation.z),
  );
  scratchPan.rotation.set(0, 0, 0);
  scratchTilt.position.set(0, 0, 0);
  scratchTilt.rotation.set(0, 0, 0);
  scratchBeam.position.set(0, 0, 0.12);
  scratchBeam.rotation.set(Math.PI / 2, 0, 0);
  scratchRoot.updateMatrixWorld(true);
  scratchBeam.getWorldPosition(sample.position);
  sample.direction
    .copy(localDirection)
    .transformDirection(scratchBeam.matrixWorld)
    .normalize();
  sample.color.setRGB(state.color.r, state.color.g, state.color.b);
  sample.intensity = state.dimmer * (fixture.type === "strobe" ? 1.2 : 0.7);
  const cones = coneCosines(profile.beamAngle * 0.85, 0.8);
  sample.cosOuter = cones.cosOuter;
  sample.cosInner = cones.cosInner;
}

export function updateHazeLightSamples(
  samples: HazeLightSample[],
  fixtures: readonly Fixture[],
  profiles: readonly FixtureProfile[],
): number {
  const ranked = fixtures
    .map((fixture) => {
      const state = resolveState(fixture);
      return { fixture, state, score: state.dimmer };
    })
    .filter((entry) => entry.score > 0.03)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_HAZE_LIGHTS);

  ranked.forEach((entry, index) => {
    const sample = samples[index];
    const profile = getProfileById(profiles, entry.fixture.profileId);
    if (!sample || !profile) {
      return;
    }
    if (isMovingHead(entry.fixture.type)) {
      writeMovingHeadSample(sample, entry.fixture, profile, entry.state);
    } else {
      writeStaticSample(sample, entry.fixture, profile, entry.state);
    }
  });

  return ranked.length;
}
