import type { Fixture, FixtureState } from "@/lighting/types";

export const PAN_SPEED_DEG = 200;
export const TILT_SPEED_DEG = 150;
export const PAN_ACCEL_DEG = 520;
export const TILT_ACCEL_DEG = 400;
export const SEEK_SNAP_SECONDS = 0.25;

export interface MotionFollowState {
  pan: number;
  tilt: number;
  panVelocity: number;
  tiltVelocity: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function createMotionFollowState(state: FixtureState): MotionFollowState {
  return {
    pan: state.pan,
    tilt: state.tilt,
    panVelocity: 0,
    tiltVelocity: 0,
  };
}

export function slewAxis(
  current: number,
  velocity: number,
  target: number,
  maxSpeed: number,
  maxAccel: number,
  dt: number,
): { value: number; velocity: number } {
  if (dt <= 0) {
    return { value: current, velocity };
  }

  const delta = target - current;
  const stoppingSpeed = Math.sqrt(Math.max(0, 2 * maxAccel * Math.abs(delta)));
  const desiredVelocity = clamp(
    Math.sign(delta) * Math.min(maxSpeed, stoppingSpeed, Math.abs(delta) / dt),
    -maxSpeed,
    maxSpeed,
  );
  const nextVelocity =
    velocity + clamp(desiredVelocity - velocity, -maxAccel * dt, maxAccel * dt);
  const nextValue = current + nextVelocity * dt;

  if ((target - current) * (target - nextValue) <= 0 && Math.abs(nextVelocity) <= maxAccel * dt) {
    return { value: target, velocity: 0 };
  }

  return { value: nextValue, velocity: nextVelocity };
}

export function followFixtureMotion(
  current: MotionFollowState,
  target: FixtureState,
  dt: number,
  snap: boolean,
): MotionFollowState {
  if (snap) {
    return createMotionFollowState(target);
  }

  const pan = slewAxis(
    current.pan,
    current.panVelocity,
    target.pan,
    PAN_SPEED_DEG,
    PAN_ACCEL_DEG,
    dt,
  );
  const tilt = slewAxis(
    current.tilt,
    current.tiltVelocity,
    target.tilt,
    TILT_SPEED_DEG,
    TILT_ACCEL_DEG,
    dt,
  );

  return {
    pan: pan.value,
    tilt: tilt.value,
    panVelocity: pan.velocity,
    tiltVelocity: tilt.velocity,
  };
}

export function applyFollowedAim(
  target: FixtureState,
  followed: MotionFollowState,
  fixture: Fixture,
): FixtureState {
  if (
    fixture.type !== "moving-head-beam" &&
    fixture.type !== "moving-head-spot" &&
    fixture.type !== "moving-head-wash" &&
    fixture.type !== "laser"
  ) {
    return target;
  }

  return {
    ...target,
    pan: followed.pan,
    tilt: followed.tilt,
  };
}
