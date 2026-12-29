import { clamp01 } from "@/core/math";
import { aimMovingHeadAt } from "@/lighting/aim";
import { clampAim } from "@/lighting/show/paths/limits";
import { spreadPhase, type PhaserSpread } from "@/lighting/show/phaser";
import {
  aimForPositionLook,
  type PositionLook,
} from "@/lighting/show/positions";
import { fnv1a32, hashToUnit } from "@/lighting/show/score/hash";
import type {
  AimPoint,
  MotionTrajectory,
  SpatialMotionMode,
  TrajectoryEase,
  TrajectoryKind,
} from "@/lighting/show/types";
import type { Fixture } from "@/lighting/types";

export interface TrajectorySample {
  pan: number;
  tilt: number;
}

function pingPong(travel: number): number {
  const wrapped = ((travel % 2) + 2) % 2;
  return wrapped <= 1 ? wrapped : 2 - wrapped;
}

function easeValue(ease: TrajectoryEase, t: number): number {
  const x = clamp01(t);
  switch (ease) {
    case "linear":
      return x;
    case "hold":
      return x < 0.82 ? 0 : (x - 0.82) / 0.18;
    case "ease-in-out":
      return x * x * (3 - 2 * x);
    case "sine":
    default:
      return 0.5 - 0.5 * Math.cos(x * Math.PI);
  }
}

function cubicBezier(
  points: [AimPoint, AimPoint, AimPoint, AimPoint],
  t: number,
): AimPoint {
  const u = 1 - t;
  const pan =
    u * u * u * points[0].pan +
    3 * u * u * t * points[1].pan +
    3 * u * t * t * points[2].pan +
    t * t * t * points[3].pan;
  const tilt =
    u * u * u * points[0].tilt +
    3 * u * u * t * points[1].tilt +
    3 * u * t * t * points[2].tilt +
    t * t * t * points[3].tilt;
  return { pan, tilt };
}

function catmullRom(points: AimPoint[], t: number): AimPoint {
  if (points.length === 0) {
    return { pan: 0, tilt: 18 };
  }
  if (points.length === 1) {
    return points[0]!;
  }
  const scaled = clamp01(t) * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(scaled));
  const local = scaled - index;
  const p0 = points[Math.max(0, index - 1)]!;
  const p1 = points[index]!;
  const p2 = points[index + 1]!;
  const p3 = points[Math.min(points.length - 1, index + 2)]!;
  const t2 = local * local;
  const t3 = t2 * local;
  return {
    pan:
      0.5 *
      (2 * p1.pan +
        (-p0.pan + p2.pan) * local +
        (2 * p0.pan - 5 * p1.pan + 4 * p2.pan - p3.pan) * t2 +
        (-p0.pan + 3 * p1.pan - 3 * p2.pan + p3.pan) * t3),
    tilt:
      0.5 *
      (2 * p1.tilt +
        (-p0.tilt + p2.tilt) * local +
        (2 * p0.tilt - 5 * p1.tilt + 4 * p2.tilt - p3.tilt) * t2 +
        (-p0.tilt + 3 * p1.tilt - 3 * p2.tilt + p3.tilt) * t3),
  };
}

function spatialAim(
  fixture: Fixture,
  look: PositionLook,
  index: number,
  count: number,
  movementScale: number,
): AimPoint {
  const stageTarget =
    look === "audience"
      ? { x: fixture.position.x * 0.15, y: 1.4, z: -8 }
      : look === "floor"
        ? { x: fixture.position.x * 0.25, y: 0.2, z: 0.4 }
        : look === "center"
          ? { x: 0, y: 1.6, z: 0.2 }
          : look === "aerial"
            ? { x: fixture.position.x * 0.1, y: 8.5, z: 1.2 }
            : look === "tunnel"
              ? { x: 0, y: 4.2, z: 2.4 }
              : look === "cross"
                ? {
                    x: fixture.position.x >= 0 ? -2.4 : 2.4,
                    y: 2.2,
                    z: 0.6,
                  }
                : {
                    x: ((index / Math.max(1, count - 1)) * 2 - 1) * 6,
                    y: 3.4,
                    z: -1.2,
                  };
  if (
    fixture.type === "moving-head-beam" ||
    fixture.type === "moving-head-spot" ||
    fixture.type === "moving-head-wash" ||
    fixture.type === "laser"
  ) {
    const aimed = aimMovingHeadAt(fixture, stageTarget);
    const fallback = aimForPositionLook(
      look,
      fixture,
      index,
      count,
      movementScale,
    );
    const center = aimForPositionLook(
      look,
      fixture,
      Math.floor(Math.max(0, count - 1) / 2),
      count,
      movementScale,
    );
    return {
      pan: aimed.pan + (fallback.pan - center.pan) * 0.22,
      tilt: Math.max(4, aimed.tilt + (fallback.tilt - center.tilt) * 0.18),
    };
  }
  return aimForPositionLook(look, fixture, index, count, movementScale);
}

function modeOffset(
  mode: SpatialMotionMode,
  fixture: Fixture,
  index: number,
  count: number,
  phase: number,
): { pan: number; tilt: number; direction: number } {
  const left = fixture.position.x < -0.4;
  const right = fixture.position.x > 0.4;
  const rear = fixture.position.z > 1.2;
  switch (mode) {
    case "mirror":
      return {
        pan: left ? -1 : right ? 1 : 0,
        tilt: 0,
        direction: left ? -1 : 1,
      };
    case "oppose":
      return {
        pan: left ? 1 : -1,
        tilt: rear ? 0.4 : -0.2,
        direction: left ? 1 : -1,
      };
    case "converge":
      return {
        pan: fixture.position.x > 0 ? -0.8 : 0.8,
        tilt: 0.2,
        direction: fixture.position.x > 0 ? -1 : 1,
      };
    case "diverge":
      return {
        pan: fixture.position.x > 0 ? 0.9 : -0.9,
        tilt: -0.15,
        direction: fixture.position.x > 0 ? 1 : -1,
      };
    case "layered":
      return {
        pan: rear ? 0.35 : -0.2,
        tilt: rear ? -0.4 : 0.25,
        direction: 1,
      };
    case "sequential":
      return {
        pan: Math.sin(phase * Math.PI * 2 + index) * 0.4,
        tilt: 0.1,
        direction: 1,
      };
    case "symmetry":
    default:
      return {
        pan: count <= 1 ? 0 : (index / (count - 1) - 0.5) * 2,
        tilt: 0,
        direction: 1,
      };
  }
}

export function fixtureTrajectoryVariation(
  trajectory: MotionTrajectory,
  fixture: Fixture,
  index: number,
  count: number,
  spread: PhaserSpread,
): { phase: number; amplitude: number; direction: number } {
  const hash = fnv1a32(`${trajectory.seed}:${fixture.id}:${index}`);
  const unit = hashToUnit(hash);
  const spreadOffset = spreadPhase(spread, index, count);
  return {
    phase: (trajectory.phaseOffset + spreadOffset + unit * 0.18) % 1,
    amplitude: trajectory.amplitude * (0.82 + unit * 0.28),
    direction:
      trajectory.spatialMode === "mirror" && fixture.position.x < 0 ? -1 : 1,
  };
}

export function evaluateTrajectory(input: {
  trajectory: MotionTrajectory;
  fixture: Fixture;
  index: number;
  count: number;
  timeSeconds: number;
  startSeconds: number;
  durationSeconds: number;
  movementScale: number;
  spread?: PhaserSpread;
}): TrajectorySample {
  const duration = Math.max(0.05, input.durationSeconds);
  const local = clamp01((input.timeSeconds - input.startSeconds) / duration);
  const variation = fixtureTrajectoryVariation(
    input.trajectory,
    input.fixture,
    input.index,
    input.count,
    input.spread ?? "linear",
  );
  const eased = easeValue(input.trajectory.ease, local);
  const travel =
    eased * Math.max(0.25, input.trajectory.cycles) + variation.phase;
  const looping =
    input.trajectory.kind === "bezier" || input.trajectory.kind === "spline";
  const cycle = looping ? pingPong(travel) : ((travel % 1) + 1) % 1;
  const hold = clamp01(input.trajectory.holdRatio);
  const motionPhase =
    cycle < hold ? 0 : (cycle - hold) / Math.max(0.05, 1 - hold);
  const base = spatialAim(
    input.fixture,
    input.trajectory.look,
    input.index,
    input.count,
    input.movementScale,
  );
  const target = spatialAim(
    input.fixture,
    input.trajectory.targetLook,
    input.index,
    input.count,
    input.movementScale,
  );
  const mode = modeOffset(
    input.trajectory.spatialMode,
    input.fixture,
    input.index,
    input.count,
    motionPhase,
  );
  const amplitude =
    58 * variation.amplitude * Math.max(0.2, input.movementScale);
  let pan = base.pan;
  let tilt = base.tilt;

  switch (input.trajectory.kind) {
    case "hold":
      pan = base.pan + input.trajectory.panOffset;
      tilt = base.tilt + input.trajectory.tiltOffset;
      break;
    case "bezier": {
      const points =
        input.trajectory.bezier ??
        ([
          base,
          {
            pan: base.pan + mode.pan * amplitude * 0.6,
            tilt: base.tilt + amplitude * 0.25,
          },
          {
            pan: target.pan - mode.pan * amplitude * 0.4,
            tilt: target.tilt - amplitude * 0.12,
          },
          target,
        ] as [AimPoint, AimPoint, AimPoint, AimPoint]);
      const sample = cubicBezier(points, motionPhase);
      pan = sample.pan;
      tilt = sample.tilt;
      break;
    }
    case "spline": {
      const points =
        input.trajectory.spline && input.trajectory.spline.length >= 2
          ? input.trajectory.spline
          : [
              base,
              {
                pan: (base.pan + target.pan) / 2,
                tilt: Math.min(base.tilt, target.tilt),
              },
              target,
            ];
      const sample = catmullRom(points, motionPhase);
      pan = sample.pan;
      tilt = sample.tilt;
      break;
    }
    case "orbit": {
      const angle = motionPhase * Math.PI * 2 * variation.direction;
      pan = base.pan + Math.sin(angle) * amplitude;
      tilt = base.tilt + Math.cos(angle) * amplitude * 0.48;
      break;
    }
    case "oscillate": {
      const wave = Math.sin(motionPhase * Math.PI * 2 * variation.direction);
      const asymmetric = wave >= 0 ? wave : wave * 0.62;
      pan =
        base.pan + asymmetric * amplitude * (0.7 + Math.abs(mode.pan) * 0.3);
      tilt = base.tilt + Math.sin(motionPhase * Math.PI) * amplitude * 0.35;
      break;
    }
    case "spatial":
    default: {
      const mix = 0.5 - 0.5 * Math.cos(motionPhase * Math.PI);
      pan =
        base.pan + (target.pan - base.pan) * mix + mode.pan * amplitude * 0.35;
      tilt =
        base.tilt +
        (target.tilt - base.tilt) * mix +
        mode.tilt * amplitude * 0.2;
      break;
    }
  }

  return clampAim(
    input.fixture,
    pan + input.trajectory.panOffset * 0.15,
    tilt + input.trajectory.tiltOffset * 0.15,
  );
}

export function chooseTrajectoryKind(
  shape: string,
  energy: number,
  seedUnit: number,
): TrajectoryKind {
  if (energy < 0.28) {
    return seedUnit < 0.55 ? "hold" : "oscillate";
  }
  if (shape === "building") {
    return seedUnit < 0.5 ? "bezier" : "spatial";
  }
  if (shape === "impact") {
    return seedUnit < 0.45 ? "spline" : "bezier";
  }
  if (shape === "decaying") {
    return seedUnit < 0.5 ? "oscillate" : "hold";
  }
  const kinds: TrajectoryKind[] = [
    "bezier",
    "spline",
    "orbit",
    "oscillate",
    "spatial",
  ];
  return kinds[Math.floor(seedUnit * kinds.length) % kinds.length] ?? "spatial";
}
