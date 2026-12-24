import { analyzePcm } from "@/audio/analysis/analyzePcm";
import {
  createFestivalFormTrack,
  createStructuredTrack,
  TEST_SAMPLE_RATE,
} from "@/audio/testFixtures";
import { createLightingProject } from "@/core/project/createProject";
import { deserializeProject, serializeProject } from "@/core/project/serialize";
import { generateProjectShow } from "@/core/project/showMutations";
import { assignShowFixtureGroups } from "@/lighting/show/assignGroups";
import { evaluateShowAtTime } from "@/lighting/show/evaluate";
import { generateLightingShow } from "@/lighting/show/generate";
import { DEFAULT_SHOW_SETTINGS } from "@/lighting/show/types";
import { describe, expect, it } from "vitest";

function analyzedProject() {
  const project = createLightingProject("Show Test");
  const analysis = analyzePcm({
    samples: createStructuredTrack(),
    sampleRate: TEST_SAMPLE_RATE,
  });
  return { ...project, analysis };
}

describe("lightshow generation", () => {
  it("assigns fixture groups from the loaded stage inventory", () => {
    const project = createLightingProject("Group Assignment");
    const assignments = assignShowFixtureGroups(
      project.fixtures,
      project.groups,
    );
    const roles = assignments.map((entry) => entry.role);

    expect(roles).toContain("rear-beams");
    expect(roles).toContain("front-moving-heads");
    expect(roles).toContain("wash");
    expect(roles).toContain("blinders");
    expect(roles).toContain("lasers");
    expect(
      assignments.reduce((sum, entry) => sum + entry.fixtureIds.length, 0),
    ).toBe(project.fixtures.length);
  });

  it("generates a deterministic show for the same seed", () => {
    const project = analyzedProject();
    const analysis = project.analysis;
    expect(analysis).not.toBeNull();
    if (!analysis) {
      return;
    }

    const first = generateLightingShow({
      analysis,
      fixtures: project.fixtures,
      groups: project.groups,
      settings: { ...DEFAULT_SHOW_SETTINGS, seed: 42 },
    });
    const second = generateLightingShow({
      analysis,
      fixtures: project.fixtures,
      groups: project.groups,
      settings: { ...DEFAULT_SHOW_SETTINGS, seed: 42 },
    });
    const third = generateLightingShow({
      analysis,
      fixtures: project.fixtures,
      groups: project.groups,
      settings: { ...DEFAULT_SHOW_SETTINGS, seed: 99 },
    });

    expect(first.effects.map((effect) => effect.type)).toEqual(
      second.effects.map((effect) => effect.type),
    );
    expect(first.effects.map((effect) => effect.startSeconds)).toEqual(
      second.effects.map((effect) => effect.startSeconds),
    );
    expect(first.effects.map((effect) => effect.phase)).toEqual(
      second.effects.map((effect) => effect.phase),
    );
    expect(
      first.effects.map((effect) => effect.type + effect.phase),
    ).not.toEqual(third.effects.map((effect) => effect.type + effect.phase));
    expect(first.effects.length).toBeGreaterThan(8);
    expect(first.beatTimes?.length).toBeGreaterThan(4);
    expect(first.sectionFeels?.length).toBe(analysis.sections.length);
  });

  it("aligns section looks to the beat grid and pulses dimmer on beats", () => {
    const project = analyzedProject();
    const analysis = project.analysis;
    expect(analysis).not.toBeNull();
    if (!analysis) {
      return;
    }

    const show = generateLightingShow({
      analysis,
      fixtures: project.fixtures,
      groups: project.groups,
      settings: { ...DEFAULT_SHOW_SETTINGS, seed: 21 },
    });
    const beatTimes = show.beatTimes ?? [];
    const lookEffects = show.effects.filter(
      (effect) =>
        effect.type !== "impact" &&
        effect.type !== "blackout" &&
        effect.type !== "blinder-hit" &&
        effect.type !== "pulse" &&
        effect.type !== "strobe-burst",
    );
    const aligned = lookEffects.filter((effect) => {
      const nearBeat = beatTimes.some(
        (beat) => Math.abs(beat - effect.startSeconds) < 0.04,
      );
      const nearSection = analysis.sections.some(
        (section) =>
          Math.abs(section.startSeconds - effect.startSeconds) < 0.04,
      );
      return nearBeat || nearSection;
    });

    expect(lookEffects.length).toBeGreaterThan(4);
    expect(aligned.length / lookEffects.length).toBeGreaterThan(0.7);

    const led = project.fixtures.find((fixture) => fixture.type === "led-bar");
    expect(led).toBeDefined();
    if (!led) {
      return;
    }

    let pulsed = false;
    for (let index = 0; index < beatTimes.length - 1; index += 1) {
      const beat = beatTimes[index] ?? 0;
      const nextBeat = beatTimes[index + 1] ?? beat + 0.5;
      if (beat < 0.4 || nextBeat - beat < 0.2) {
        continue;
      }
      const onBeat = evaluateShowAtTime(show, project.fixtures, beat + 0.012);
      const offBeat = evaluateShowAtTime(
        show,
        project.fixtures,
        beat + (nextBeat - beat) * 0.55,
      );
      const onDimmer = onBeat[led.id]?.dimmer ?? 0;
      const offDimmer = offBeat[led.id]?.dimmer ?? 0;
      if (onDimmer > 0.05) {
        expect(onDimmer).toBeGreaterThan(offDimmer);
        pulsed = true;
        break;
      }
    }
    expect(pulsed).toBe(true);
  });

  it("keeps the same look across beats inside a phrase", () => {
    const project = analyzedProject();
    const analysis = project.analysis;
    expect(analysis).not.toBeNull();
    if (!analysis) {
      return;
    }

    const show = generateLightingShow({
      analysis,
      fixtures: project.fixtures,
      groups: project.groups,
      settings: { ...DEFAULT_SHOW_SETTINGS, seed: 21 },
    });
    const beatTimes = show.beatTimes ?? [];
    const led = project.fixtures.find((fixture) => fixture.type === "led-bar");
    expect(led).toBeDefined();
    if (!led || beatTimes.length < 4) {
      return;
    }

    const lookEffects = show.effects.filter(
      (effect) =>
        effect.type === "color-chase" ||
        effect.type === "wash" ||
        effect.type === "position" ||
        effect.type === "chase" ||
        effect.type === "alternating",
    );
    const shortLooks = lookEffects.filter(
      (effect) => effect.durationSeconds < 1.2,
    );
    expect(shortLooks.length / Math.max(1, lookEffects.length)).toBeLessThan(
      0.35,
    );

    const firstBeat = beatTimes[2] ?? 0;
    const secondBeat = beatTimes[3] ?? firstBeat + 0.5;
    const first = evaluateShowAtTime(show, project.fixtures, firstBeat + 0.02)[
      led.id
    ];
    const second = evaluateShowAtTime(
      show,
      project.fixtures,
      secondBeat + 0.02,
    )[led.id];
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    if (!first || !second) {
      return;
    }
    expect(second.color.r).toBeCloseTo(first.color.r, 1);
    expect(second.color.g).toBeCloseTo(first.color.g, 1);
    expect(second.color.b).toBeCloseTo(first.color.b, 1);
  });

  it("keeps intro lighting calmer than the drop and stores musical events", () => {
    const project = createLightingProject("Musical Show");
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
    const intro = analysis.sections.find((section) => section.kind === "intro");
    const drop = analysis.sections.find((section) => section.kind === "drop");
    expect(intro).toBeDefined();
    expect(drop).toBeDefined();
    expect(show.kickTimes?.length ?? 0).toBeGreaterThan(4);
    if (!intro || !drop) {
      return;
    }

    const beam = project.fixtures.find(
      (fixture) => fixture.type === "moving-head-beam",
    );
    expect(beam).toBeDefined();
    if (!beam) {
      return;
    }

    const introState = evaluateShowAtTime(
      show,
      project.fixtures,
      (intro.startSeconds + intro.endSeconds) / 2,
    )[beam.id];
    const dropState = evaluateShowAtTime(
      show,
      project.fixtures,
      (drop.startSeconds + drop.endSeconds) / 2,
    )[beam.id];
    expect(dropState?.dimmer ?? 0).toBeGreaterThan(introState?.dimmer ?? 1);
  });

  it("keeps intro aim parked and drives drop movement without kick shake", () => {
    const project = createLightingProject("Held Looks");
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
    const intro = analysis.sections.find((section) => section.kind === "intro");
    const drop = analysis.sections.find((section) => section.kind === "drop");
    const beam = project.fixtures.find(
      (fixture) => fixture.type === "moving-head-beam",
    );
    expect(intro).toBeDefined();
    expect(drop).toBeDefined();
    expect(beam).toBeDefined();
    expect(show.effects.some((effect) => effect.type === "position")).toBe(
      true,
    );
    if (!intro || !drop || !beam) {
      return;
    }

    const introMoves = show.effects.filter(
      (effect) =>
        (effect.type === "circle" ||
          effect.type === "sweep" ||
          effect.type === "wave" ||
          effect.type === "tilt-wave") &&
        effect.startSeconds >= intro.startSeconds &&
        effect.startSeconds < intro.endSeconds,
    );
    const dropMoves = show.effects.filter(
      (effect) =>
        (effect.type === "circle" ||
          effect.type === "sweep" ||
          effect.type === "wave") &&
        effect.startSeconds >= drop.startSeconds &&
        effect.startSeconds < drop.endSeconds,
    );
    expect(introMoves).toHaveLength(0);
    expect(dropMoves.length).toBeGreaterThan(0);

    const introAt = (intro.startSeconds + intro.endSeconds) / 2;
    const introHeld = evaluateShowAtTime(show, project.fixtures, introAt)[
      beam.id
    ];
    const introLater = evaluateShowAtTime(
      show,
      project.fixtures,
      introAt + 0.18,
    )[beam.id];
    expect(introLater?.pan).toBeCloseTo(introHeld?.pan ?? 0, 1);
    expect(introLater?.tilt).toBeCloseTo(introHeld?.tilt ?? 0, 1);

    const dropAt =
      drop.startSeconds + (drop.endSeconds - drop.startSeconds) * 0.4;
    const dropHeld = evaluateShowAtTime(show, project.fixtures, dropAt)[
      beam.id
    ];
    const dropLater = evaluateShowAtTime(show, project.fixtures, dropAt + 0.28)[
      beam.id
    ];
    expect(dropHeld).toBeDefined();
    expect(dropLater).toBeDefined();
    if (!dropHeld || !dropLater) {
      return;
    }
    expect(
      Math.abs(dropLater.pan - dropHeld.pan) +
        Math.abs(dropLater.tilt - dropHeld.tilt),
    ).toBeGreaterThan(4);

    const kick = (show.kickTimes ?? []).find(
      (time) => time > dropAt && time < dropAt + 1.2,
    );
    expect(kick).toBeDefined();
    if (kick === undefined) {
      return;
    }
    const beforeKick = evaluateShowAtTime(show, project.fixtures, kick - 0.04)[
      beam.id
    ];
    const onKick = evaluateShowAtTime(show, project.fixtures, kick + 0.012)[
      beam.id
    ];
    const afterKick = evaluateShowAtTime(show, project.fixtures, kick + 0.08)[
      beam.id
    ];
    const kickJump =
      Math.abs((onKick?.pan ?? 0) - (beforeKick?.pan ?? 0)) +
      Math.abs((onKick?.tilt ?? 0) - (beforeKick?.tilt ?? 0));
    const afterJump =
      Math.abs((afterKick?.pan ?? 0) - (onKick?.pan ?? 0)) +
      Math.abs((afterKick?.tilt ?? 0) - (onKick?.tilt ?? 0));
    const controlA = evaluateShowAtTime(show, project.fixtures, kick - 0.42)[
      beam.id
    ];
    const controlB = evaluateShowAtTime(show, project.fixtures, kick - 0.368)[
      beam.id
    ];
    const controlJump =
      Math.abs((controlB?.pan ?? 0) - (controlA?.pan ?? 0)) +
      Math.abs((controlB?.tilt ?? 0) - (controlA?.tilt ?? 0));
    expect(kickJump).toBeLessThan(controlJump * 1.8 + 2);
    expect(afterJump).toBeLessThan(controlJump * 1.8 + 2);
  });

  it("ramps build-up intensity and movement into the drop", () => {
    const project = createLightingProject("Build Drop");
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
    const intro = analysis.sections.find((section) => section.kind === "intro");
    const buildup = analysis.sections.find(
      (section) => section.kind === "build-up",
    );
    const drop = analysis.sections.find((section) => section.kind === "drop");
    const beam = project.fixtures.find(
      (fixture) => fixture.type === "moving-head-beam",
    );
    expect(intro).toBeDefined();
    expect(buildup).toBeDefined();
    expect(drop).toBeDefined();
    expect(beam).toBeDefined();
    if (!intro || !buildup || !drop || !beam) {
      return;
    }

    const buildupMoves = show.effects.filter(
      (effect) =>
        (effect.type === "sweep" ||
          effect.type === "circle" ||
          effect.type === "wave") &&
        effect.startSeconds >= buildup.startSeconds &&
        effect.startSeconds < buildup.endSeconds,
    );
    expect(buildupMoves.length).toBeGreaterThan(0);

    const beams = project.fixtures.filter(
      (fixture) => fixture.type === "moving-head-beam",
    );
    const brightestBeam = (
      timeSeconds: number,
    ): { dimmer: number; pan: number; tilt: number } | null => {
      const states = evaluateShowAtTime(show, project.fixtures, timeSeconds);
      return beams.reduce<{ dimmer: number; pan: number; tilt: number } | null>(
        (best, fixture) => {
          const state = states[fixture.id];
          if (!state) {
            return best;
          }
          if (!best || state.dimmer > best.dimmer) {
            return state;
          }
          return best;
        },
        null,
      );
    };
    const introDimmer =
      brightestBeam((intro.startSeconds + intro.endSeconds) / 2)?.dimmer ?? 0;
    const buildupStart = brightestBeam(buildup.startSeconds + 0.2);
    const buildupEnd = brightestBeam(
      Math.max(buildup.startSeconds + 0.3, buildup.endSeconds - 0.22),
    );
    const dropDimmer = brightestBeam(drop.startSeconds + 0.35)?.dimmer ?? 0;
    expect(buildupStart).not.toBeNull();
    expect(buildupEnd).not.toBeNull();
    if (!buildupStart || !buildupEnd) {
      return;
    }
    expect(buildupEnd.dimmer).toBeGreaterThan(introDimmer);
    expect(dropDimmer).toBeGreaterThan(introDimmer);
    expect(buildupEnd.dimmer).toBeGreaterThan(0.45);

    const buildupLater = evaluateShowAtTime(
      show,
      project.fixtures,
      buildup.startSeconds + 0.55,
    )[beam.id];
    const buildupHeld = evaluateShowAtTime(
      show,
      project.fixtures,
      buildup.startSeconds + 0.2,
    )[beam.id];
    expect(
      Math.abs((buildupLater?.pan ?? 0) - (buildupHeld?.pan ?? 0)) +
        Math.abs((buildupLater?.tilt ?? 0) - (buildupHeld?.tilt ?? 0)),
    ).toBeGreaterThan(3);
  });

  it("evaluates fixture states from the timeline and recovers after seeking", () => {
    const project = analyzedProject();
    const analysis = project.analysis;
    expect(analysis).not.toBeNull();
    if (!analysis) {
      return;
    }

    const show = generateLightingShow({
      analysis,
      fixtures: project.fixtures,
      groups: project.groups,
      settings: { ...DEFAULT_SHOW_SETTINGS, seed: 7 },
    });

    const atTwo = evaluateShowAtTime(show, project.fixtures, 2);
    const atNine = evaluateShowAtTime(show, project.fixtures, 9);
    const backToTwo = evaluateShowAtTime(show, project.fixtures, 2);
    const fixtureId = project.fixtures[0]?.id ?? "";

    expect(atTwo[fixtureId]).toEqual(backToTwo[fixtureId]);
    expect(Object.keys(atNine)).toHaveLength(project.fixtures.length);
    expect(atTwo[fixtureId]?.dimmer).toBeGreaterThanOrEqual(0);
  });

  it("keeps fixtures that the show does not drive at their authored state", () => {
    const project = analyzedProject();
    const analysis = project.analysis;
    expect(analysis).not.toBeNull();
    if (!analysis) {
      return;
    }

    const show = generateLightingShow({
      analysis,
      fixtures: project.fixtures,
      groups: project.groups,
      settings: { ...DEFAULT_SHOW_SETTINGS, seed: 5 },
    });
    const laser = project.fixtures.find((fixture) => fixture.type === "laser");
    expect(laser).toBeDefined();
    if (!laser) {
      return;
    }

    const stripped = {
      ...show,
      effects: show.effects
        .map((effect) => ({
          ...effect,
          fixtureIds: effect.fixtureIds.filter((id) => id !== laser.id),
        }))
        .filter((effect) => effect.fixtureIds.length > 0),
    };
    const evaluated = evaluateShowAtTime(stripped, project.fixtures, 1.5);
    expect(evaluated[laser.id]?.dimmer).toBe(laser.state.dimmer);
    expect(evaluated[laser.id]?.color).toEqual(laser.state.color);
  });

  it("serializes and restores analysis and generated show data", () => {
    const project = analyzedProject();
    const withShow = generateProjectShow(project, {
      ...DEFAULT_SHOW_SETTINGS,
      seed: 11,
    });
    const restored = deserializeProject(serializeProject(withShow));

    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }

    expect(restored.project.analysis?.bpm).toBe(withShow.analysis?.bpm);
    expect(restored.project.show.generated?.seed).toBe(11);
    expect(restored.project.show.generated?.effects.length).toBe(
      withShow.show.generated?.effects.length,
    );
  });

  it("regenerates a schema 4 show so newly added lasers are driven", () => {
    const project = analyzedProject();
    const withShow = generateProjectShow(project, {
      ...DEFAULT_SHOW_SETTINGS,
      seed: 19,
    });
    const legacyFixtures = withShow.fixtures.filter(
      (fixture) => fixture.type !== "laser",
    );
    const legacyShow = withShow.show.generated;
    expect(legacyShow).not.toBeNull();
    if (!legacyShow) {
      return;
    }

    const restored = deserializeProject({
      format: "fls-project",
      schemaVersion: 4,
      project: {
        ...withShow,
        schemaVersion: 4,
        fixtures: legacyFixtures,
        groups: withShow.groups.filter((group) => group.name !== "Lasers"),
        show: {
          ...withShow.show,
          generated: {
            ...legacyShow,
            effects: legacyShow.effects.map((effect) => ({
              ...effect,
              fixtureIds: effect.fixtureIds.filter((id) =>
                legacyFixtures.some((fixture) => fixture.id === id),
              ),
            })),
          },
        },
      },
    });

    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }

    const laserIds = restored.project.fixtures
      .filter((fixture) => fixture.type === "laser")
      .map((fixture) => fixture.id);
    const driven = new Set(
      restored.project.show.generated?.effects.flatMap(
        (effect) => effect.fixtureIds,
      ) ?? [],
    );
    expect(laserIds.length).toBeGreaterThan(0);
    expect(laserIds.every((id) => driven.has(id))).toBe(true);
  });
});
