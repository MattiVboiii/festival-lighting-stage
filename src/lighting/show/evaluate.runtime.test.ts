import { analyzePcm } from "@/audio/analysis/analyzePcm";
import { createFestivalFormTrack, TEST_SAMPLE_RATE } from "@/audio/testFixtures";
import { createLightingProject } from "@/core/project/createProject";
import { evaluateShowAtTime } from "@/lighting/show/evaluate";
import { makeEffect } from "@/lighting/show/factory";
import { generateLightingShow } from "@/lighting/show/generate";
import { compileShow } from "@/lighting/show/runtime";
import { createSeededRng } from "@/lighting/show/rng";
import { DEFAULT_SHOW_SETTINGS } from "@/lighting/show/types";
import { describe, expect, it } from "vitest";

function generatedShow() {
  const project = createLightingProject("Runtime Show");
  const analysis = analyzePcm({
    samples: createFestivalFormTrack(),
    sampleRate: TEST_SAMPLE_RATE,
  });
  const show = generateLightingShow({
    analysis,
    fixtures: project.fixtures,
    groups: project.groups,
    settings: { ...DEFAULT_SHOW_SETTINGS, seed: 21 },
  });
  return { project, show };
}

describe("compiled show evaluator", () => {
  it("reuses compiled membership and stays deterministic across seeks", () => {
    const { project, show } = generatedShow();
    const compiled = compileShow(show, project.fixtures);
    expect(compiled.drivenIds.size).toBeGreaterThan(4);
    expect(compileShow(show, project.fixtures)).toBe(compiled);

    const first = evaluateShowAtTime(show, project.fixtures, 3.2);
    evaluateShowAtTime(show, project.fixtures, 18.4);
    const again = evaluateShowAtTime(show, project.fixtures, 3.2);
    const fixtureId = project.fixtures[0]?.id ?? "";
    expect(again[fixtureId]).toEqual(first[fixtureId]);
  });

  it("evaluates a generated show quickly enough for playback", () => {
    const { project, show } = generatedShow();
    const started = performance.now();
    for (let index = 0; index < 120; index += 1) {
      evaluateShowAtTime(show, project.fixtures, index * 0.05);
    }
    expect(performance.now() - started).toBeLessThan(1500);
  });

  it("lets generated moving-head spots keep evaluated pan and tilt", () => {
    const { project, show } = generatedShow();
    const spot = project.fixtures.find(
      (fixture) => fixture.type === "moving-head-spot",
    );
    expect(spot).toBeDefined();
    if (!spot) {
      return;
    }
    const drop = show.sectionFeels?.find((feel) => feel.kind === "drop");
    const time = drop
      ? drop.startSeconds + 0.8
      : Math.min(show.durationSeconds - 0.2, 8);
    const state = evaluateShowAtTime(show, project.fixtures, time)[spot.id];
    expect(state).toBeDefined();
    if (!state) {
      return;
    }
    const moved =
      Math.abs(state.pan - spot.state.pan) > 0.4 ||
      Math.abs(state.tilt - spot.state.tilt) > 0.4;
    expect(moved || state.dimmer > 0.05).toBe(true);
  });

  it("resolves random effects with deterministic seeded aims", () => {
    const { project, show } = generatedShow();
    const beam = project.fixtures.find(
      (fixture) => fixture.type === "moving-head-beam",
    );
    expect(beam).toBeDefined();
    if (!beam) {
      return;
    }
    const rng = createSeededRng(4);
    const randomShow = {
      ...show,
      effects: [
        makeEffect(
          rng,
          "random",
          0,
          4,
          [beam.id],
          [],
          DEFAULT_SHOW_SETTINGS,
          { intensity: 1, phase: 0.3, speed: 0.5 },
        )!,
      ],
    };
    const a = evaluateShowAtTime(randomShow, project.fixtures, 1.2)[beam.id];
    const b = evaluateShowAtTime(randomShow, project.fixtures, 1.2)[beam.id];
    expect(a).toEqual(b);
    expect(a?.pan === 0 && a.tilt === 18).toBe(false);
  });

  it("gives blackout priority over strobe and impact overlays", () => {
    const { project, show } = generatedShow();
    const beam = project.fixtures.find(
      (fixture) => fixture.type === "moving-head-beam",
    );
    if (!beam) {
      return;
    }
    const rng = createSeededRng(2);
    const stacked = {
      ...show,
      effects: [
        makeEffect(rng, "position", 0, 4, [beam.id], [], DEFAULT_SHOW_SETTINGS, {
          intensity: 1,
          phase: 0.2,
        })!,
        makeEffect(rng, "strobe-burst", 1, 0.4, [beam.id], [], DEFAULT_SHOW_SETTINGS, {
          intensity: 1,
          speed: 8,
        })!,
        makeEffect(rng, "blackout", 1.05, 0.2, [beam.id], [], DEFAULT_SHOW_SETTINGS, {
          intensity: 1,
        })!,
      ],
    };
    const state = evaluateShowAtTime(stacked, project.fixtures, 1.1)[beam.id];
    expect(state?.dimmer ?? 1).toBeLessThan(0.02);
  });
});
