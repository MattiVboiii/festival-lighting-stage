import { createLightingProject } from "@/core/project/createProject";
import { clampAim } from "@/lighting/show/paths/limits";
import { evaluateTrajectory } from "@/lighting/show/paths/trajectories";
import type { MotionTrajectory } from "@/lighting/show/types";
import { describe, expect, it } from "vitest";

const TRAJECTORY: MotionTrajectory = {
  kind: "bezier",
  spatialMode: "mirror",
  look: "fan",
  targetLook: "cross",
  amplitude: 0.22,
  cycles: 2,
  holdRatio: 0.1,
  ease: "sine",
  panOffset: 0,
  tiltOffset: 0,
  phaseOffset: 0.1,
  seed: 11,
};

describe("motion trajectories", () => {
  it("keeps aims inside fixture limits", () => {
    const project = createLightingProject("Trajectory Limits");
    const beam = project.fixtures.find(
      (fixture) => fixture.type === "moving-head-beam",
    );
    expect(beam).toBeDefined();
    if (!beam) {
      return;
    }
    const sample = evaluateTrajectory({
      trajectory: TRAJECTORY,
      fixture: beam,
      index: 0,
      count: 8,
      timeSeconds: 1.4,
      startSeconds: 0,
      durationSeconds: 4,
      movementScale: 1.4,
    });
    const clamped = clampAim(beam, sample.pan, sample.tilt);
    expect(sample.pan).toBe(clamped.pan);
    expect(sample.tilt).toBe(clamped.tilt);
    expect(sample.tilt).toBeGreaterThanOrEqual(0);
    expect(sample.tilt).toBeLessThanOrEqual(90);
  });

  it("gives neighboring fixtures coordinated but different aims", () => {
    const project = createLightingProject("Fixture Variation");
    const beams = project.fixtures.filter(
      (fixture) => fixture.type === "moving-head-beam",
    );
    expect(beams.length).toBeGreaterThan(2);
    const first = beams[0];
    const second = beams[1];
    if (!first || !second) {
      return;
    }
    const a = evaluateTrajectory({
      trajectory: TRAJECTORY,
      fixture: first,
      index: 0,
      count: beams.length,
      timeSeconds: 1.1,
      startSeconds: 0,
      durationSeconds: 4,
      movementScale: 1,
    });
    const b = evaluateTrajectory({
      trajectory: TRAJECTORY,
      fixture: second,
      index: 1,
      count: beams.length,
      timeSeconds: 1.1,
      startSeconds: 0,
      durationSeconds: 4,
      movementScale: 1,
    });
    expect(`${a.pan.toFixed(2)}:${a.tilt.toFixed(2)}`).not.toBe(
      `${b.pan.toFixed(2)}:${b.tilt.toFixed(2)}`,
    );
  });

  it("travels a readable path across a phrase", () => {
    const project = createLightingProject("Trajectory Travel");
    const beam = project.fixtures.find(
      (fixture) => fixture.type === "moving-head-beam",
    );
    expect(beam).toBeDefined();
    if (!beam) {
      return;
    }
    const sample = (timeSeconds: number) =>
      evaluateTrajectory({
        trajectory: TRAJECTORY,
        fixture: beam,
        index: 2,
        count: 8,
        timeSeconds,
        startSeconds: 0,
        durationSeconds: 6,
        movementScale: 1,
      });
    const start = sample(0.4);
    const later = sample(1.6);
    expect(
      Math.abs(later.pan - start.pan) + Math.abs(later.tilt - start.tilt),
    ).toBeGreaterThan(3);
  });

  it("returns the same aim when seeking back to a timestamp", () => {
    const project = createLightingProject("Seek Trajectory");
    const beam = project.fixtures.find(
      (fixture) => fixture.type === "moving-head-beam",
    );
    if (!beam) {
      return;
    }
    const sample = (timeSeconds: number) =>
      evaluateTrajectory({
        trajectory: TRAJECTORY,
        fixture: beam,
        index: 2,
        count: 8,
        timeSeconds,
        startSeconds: 0,
        durationSeconds: 6,
        movementScale: 1,
      });
    expect(sample(2.25)).toEqual(sample(2.25));
  });
});
