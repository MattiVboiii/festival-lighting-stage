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
import { lookFromPhase } from "@/lighting/show/positions";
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
        effect.type === "trajectory" ||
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

    const brightest = (timeSeconds: number, type: string): number => {
      const states = evaluateShowAtTime(show, project.fixtures, timeSeconds);
      return project.fixtures
        .filter((fixture) => fixture.type === type)
        .reduce(
          (best, fixture) => Math.max(best, states[fixture.id]?.dimmer ?? 0),
          0,
        );
    };
    expect(
      brightest((drop.startSeconds + drop.endSeconds) / 2, "moving-head-beam"),
    ).toBeGreaterThan(
      brightest(
        (intro.startSeconds + intro.endSeconds) / 2,
        "moving-head-beam",
      ),
    );
  });

  it("moves intro and drop with the song and avoids kick shake", () => {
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
          effect.type === "tilt-wave" ||
          effect.type === "trajectory" ||
          effect.type === "chase" ||
          effect.type === "alternating") &&
        effect.startSeconds >= intro.startSeconds &&
        effect.startSeconds < intro.endSeconds,
    );
    const dropMoves = show.effects.filter(
      (effect) =>
        (effect.type === "circle" ||
          effect.type === "sweep" ||
          effect.type === "wave" ||
          effect.type === "tilt-wave" ||
          effect.type === "trajectory" ||
          effect.type === "alternating" ||
          effect.type === "chase") &&
        effect.startSeconds >= drop.startSeconds &&
        effect.startSeconds < drop.endSeconds,
    );
    expect(introMoves.length).toBeGreaterThan(0);
    expect(dropMoves.length).toBeGreaterThan(0);
    expect(
      dropMoves.some(
        (effect) => effect.type === "chase" || effect.type === "alternating",
      ),
    ).toBe(true);
    expect(
      new Set(dropMoves.map((effect) => effect.type)).size,
    ).toBeGreaterThan(1);

    const introAt = (intro.startSeconds + intro.endSeconds) / 2;
    const movers = project.fixtures.filter(
      (fixture) =>
        fixture.type === "moving-head-beam" ||
        fixture.type === "moving-head-spot" ||
        fixture.type === "moving-head-wash",
    );
    const introHeld = evaluateShowAtTime(show, project.fixtures, introAt);
    const introLater = evaluateShowAtTime(
      show,
      project.fixtures,
      introAt + 0.7,
    );
    const introTravel = movers.reduce((best, fixture) => {
      const start = introHeld[fixture.id];
      const later = introLater[fixture.id];
      if (!start || !later || start.dimmer < 0.05) {
        return best;
      }
      return Math.max(
        best,
        Math.abs(later.pan - start.pan) + Math.abs(later.tilt - start.tilt),
      );
    }, 0);
    const introOnA = movers
      .filter((fixture) => (introHeld[fixture.id]?.dimmer ?? 0) > 0.2)
      .map((fixture) => fixture.id)
      .join(",");
    const introOnB = movers
      .filter((fixture) => (introLater[fixture.id]?.dimmer ?? 0) > 0.2)
      .map((fixture) => fixture.id)
      .join(",");
    expect(introTravel > 0.4 || introOnA !== introOnB).toBe(true);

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
    const dropTravel =
      Math.abs(dropLater.pan - dropHeld.pan) +
      Math.abs(dropLater.tilt - dropHeld.tilt);
    expect(dropTravel).toBeLessThan(28);
    const dropSweep = evaluateShowAtTime(show, project.fixtures, dropAt + 0.9)[
      beam.id
    ];
    expect(dropSweep).toBeDefined();
    if (dropSweep) {
      expect(
        Math.abs(dropSweep.pan - dropHeld.pan) +
          Math.abs(dropSweep.tilt - dropHeld.tilt),
      ).toBeGreaterThan(3);
    }

    const dropBeats = (show.beatTimes ?? []).filter(
      (time) => time > drop.startSeconds + 0.4 && time < drop.endSeconds - 0.4,
    );
    const beams = project.fixtures.filter(
      (fixture) => fixture.type === "moving-head-beam",
    );
    const onAt = (timeSeconds: number) => {
      const states = evaluateShowAtTime(show, project.fixtures, timeSeconds);
      return beams
        .filter((fixture) => (states[fixture.id]?.dimmer ?? 0) > 0.2)
        .map((fixture) => fixture.id)
        .join(",");
    };
    const swapped = dropBeats.some((beat, index) => {
      const nextBeat = dropBeats[index + 1];
      if (nextBeat === undefined) {
        return false;
      }
      const gap = nextBeat - beat;
      return onAt(beat + gap * 0.7) !== onAt(nextBeat + gap * 0.7);
    });
    expect(swapped).toBe(true);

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
    expect(kickJump).toBeLessThan(controlJump * 3 + 4);
    expect(afterJump).toBeLessThan(controlJump * 3 + 4);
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
          effect.type === "wave" ||
          effect.type === "tilt-wave" ||
          effect.type === "trajectory" ||
          effect.type === "chase" ||
          effect.type === "alternating") &&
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

    const buildupHeld = evaluateShowAtTime(
      show,
      project.fixtures,
      buildup.startSeconds + 0.2,
    );
    const buildupLater = evaluateShowAtTime(
      show,
      project.fixtures,
      buildup.startSeconds + 0.55,
    );
    const buildupTravel = beams.reduce((best, fixture) => {
      const start = buildupHeld[fixture.id];
      const later = buildupLater[fixture.id];
      if (!start || !later || start.dimmer < 0.05) {
        return best;
      }
      return Math.max(
        best,
        Math.abs(later.pan - start.pan) + Math.abs(later.tilt - start.tilt),
      );
    }, 0);
    const buildupBeatA = evaluateShowAtTime(
      show,
      project.fixtures,
      buildup.startSeconds + 0.2,
    );
    const buildupBeatB = evaluateShowAtTime(
      show,
      project.fixtures,
      buildup.startSeconds + 0.7,
    );
    const buildupOnA = beams
      .filter((fixture) => (buildupBeatA[fixture.id]?.dimmer ?? 0) > 0.2)
      .map((fixture) => fixture.id)
      .join(",");
    const buildupOnB = beams
      .filter((fixture) => (buildupBeatB[fixture.id]?.dimmer ?? 0) > 0.2)
      .map((fixture) => fixture.id)
      .join(",");
    expect(buildupTravel > 0.6 || buildupOnA !== buildupOnB).toBe(true);

    const buildupLooks = show.effects.filter(
      (effect) =>
        effect.type === "position" &&
        effect.startSeconds >= buildup.startSeconds &&
        effect.startSeconds < buildup.endSeconds &&
        effect.fixtureIds.includes(beam.id),
    );
    expect(buildupLooks.length).toBeGreaterThan(1);
    expect(
      new Set(buildupLooks.map((effect) => lookFromPhase(effect.phase))).size,
    ).toBeGreaterThan(1);
    const buildupMovesByTime = [...buildupMoves].sort(
      (left, right) => left.startSeconds - right.startSeconds,
    );
    const earlyMove = buildupMovesByTime[0];
    const lateMove = buildupMovesByTime.at(-1);
    expect(earlyMove).toBeDefined();
    expect(lateMove).toBeDefined();
    if (earlyMove && lateMove) {
      expect(lateMove.speed).toBeGreaterThan(earlyMove.speed);
    }
    expect(
      show.effects.some(
        (effect) =>
          effect.type === "blackout" &&
          effect.startSeconds >= buildup.endSeconds - 0.3 &&
          effect.startSeconds < buildup.endSeconds,
      ),
    ).toBe(true);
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

  it("changes movement and color between songs and inside a drop", () => {
    const project = createLightingProject("Unique Songs");
    const festival = analyzePcm({
      samples: createFestivalFormTrack(),
      sampleRate: TEST_SAMPLE_RATE,
    });
    const structured = analyzePcm({
      samples: createStructuredTrack(),
      sampleRate: TEST_SAMPLE_RATE,
    });
    const festivalShow = generateLightingShow({
      analysis: festival,
      fixtures: project.fixtures,
      groups: project.groups,
      settings: { ...DEFAULT_SHOW_SETTINGS, seed: 21 },
    });
    const structuredShow = generateLightingShow({
      analysis: structured,
      fixtures: project.fixtures,
      groups: project.groups,
      settings: { ...DEFAULT_SHOW_SETTINGS, seed: 21 },
    });
    const signature = (show: typeof festivalShow) =>
      show.effects
        .filter(
          (effect) =>
            effect.type === "position" ||
            effect.type === "trajectory" ||
            effect.type === "sweep" ||
            effect.type === "circle" ||
            effect.type === "wave" ||
            effect.type === "tilt-wave",
        )
        .map(
          (effect) =>
            `${effect.type}:${effect.phase.toFixed(3)}:${effect.color.r.toFixed(2)}:${effect.amplitude.toFixed(2)}`,
        )
        .join("|");

    expect(signature(festivalShow)).not.toBe(signature(structuredShow));

    const drop = festival.sections.find((section) => section.kind === "drop");
    expect(drop).toBeDefined();
    if (!drop) {
      return;
    }
    const dropLooks = festivalShow.effects.filter(
      (effect) =>
        effect.type === "position" &&
        effect.startSeconds >= drop.startSeconds &&
        effect.startSeconds < drop.endSeconds,
    );
    expect(
      new Set(dropLooks.map((effect) => effect.phase)).size,
    ).toBeGreaterThan(1);
    expect(
      new Set(dropLooks.map((effect) => effect.color.r.toFixed(2))).size,
    ).toBeGreaterThan(1);
  });

  it("lights different fixture groups in the intro, vocal break, and drop", () => {
    const project = createLightingProject("Cast Changes");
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
    if (!intro || !drop) {
      return;
    }

    const litCount = (timeSeconds: number, type: string) => {
      const states = evaluateShowAtTime(show, project.fixtures, timeSeconds);
      return project.fixtures.filter(
        (fixture) =>
          fixture.type === type && (states[fixture.id]?.dimmer ?? 0) > 0.04,
      ).length;
    };
    const introAt = (intro.startSeconds + intro.endSeconds) / 2;
    const dropAt =
      drop.startSeconds + (drop.endSeconds - drop.startSeconds) * 0.4;
    const introBeams = litCount(introAt, "moving-head-beam");
    const dropBeams = litCount(dropAt, "moving-head-beam");
    const introLasers = litCount(introAt, "laser");
    const dropLasers = litCount(dropAt, "laser");

    expect(introBeams).toBeGreaterThan(0);
    expect(introBeams).toBeLessThanOrEqual(dropBeams);
    expect(introLasers).toBe(0);
    expect(dropLasers).toBeGreaterThan(0);
    expect(litCount(introAt, "moving-head-spot")).toBeLessThan(
      litCount(dropAt, "moving-head-spot") + 1,
    );

    const vocal = analysis.vocalRegions.find(
      (region) => region.endSeconds - region.startSeconds > 0.6,
    );
    if (!vocal) {
      return;
    }
    const vocalAt = (vocal.startSeconds + vocal.endSeconds) / 2;
    const vocalSection = analysis.sections.find(
      (section) =>
        vocalAt >= section.startSeconds && vocalAt < section.endSeconds,
    );
    if (vocalSection?.kind === "drop") {
      return;
    }
    expect(litCount(vocalAt, "moving-head-spot")).toBeGreaterThan(0);
    expect(litCount(vocalAt, "laser")).toBe(0);
  });

  it("keeps drop blinders sparse and off the lasers", () => {
    const project = createLightingProject("Drop Hits");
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
    const drop = analysis.sections.find((section) => section.kind === "drop");
    expect(drop).toBeDefined();
    if (!drop) {
      return;
    }
    const dropKicks = (show.kickTimes ?? []).filter(
      (time) => time >= drop.startSeconds && time < drop.endSeconds,
    );
    const dropBlinders = show.effects.filter(
      (effect) =>
        effect.type === "blinder-hit" &&
        effect.startSeconds >= drop.startSeconds &&
        effect.startSeconds < drop.endSeconds,
    );
    const laserIds = new Set(
      project.fixtures
        .filter((fixture) => fixture.type === "laser")
        .map((fixture) => fixture.id),
    );
    expect(dropKicks.length).toBeGreaterThan(4);
    expect(dropBlinders.length).toBeLessThan(dropKicks.length / 2);
    expect(
      dropBlinders.every((effect) =>
        effect.fixtureIds.every((id) => !laserIds.has(id)),
      ),
    ).toBe(true);
  });

  it("strobes moving heads and washes on drops and leaves intros still", () => {
    const project = createLightingProject("Mover Strobes");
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
    const wash = project.fixtures.find(
      (fixture) => fixture.type === "moving-head-wash",
    );
    expect(intro).toBeDefined();
    expect(drop).toBeDefined();
    expect(beam).toBeDefined();
    expect(wash).toBeDefined();
    if (!intro || !drop || !beam || !wash) {
      return;
    }

    const laserIds = new Set(
      project.fixtures
        .filter((fixture) => fixture.type === "laser")
        .map((fixture) => fixture.id),
    );
    const introStrobes = show.effects.filter(
      (effect) =>
        effect.type === "strobe-burst" &&
        effect.startSeconds >= intro.startSeconds &&
        effect.startSeconds < intro.endSeconds,
    );
    const dropStrobes = show.effects.filter(
      (effect) =>
        effect.type === "strobe-burst" &&
        effect.startSeconds >= drop.startSeconds &&
        effect.startSeconds < drop.endSeconds,
    );
    const dropBeats = (show.beatTimes ?? []).filter(
      (time) => time >= drop.startSeconds && time < drop.endSeconds,
    );
    expect(introStrobes).toHaveLength(0);
    expect(dropStrobes.length).toBeGreaterThan(0);
    expect(dropStrobes.length).toBeLessThan(Math.max(2, dropBeats.length / 2));
    expect(
      dropStrobes.every(
        (effect) =>
          effect.fixtureIds.includes(beam.id) &&
          effect.fixtureIds.includes(wash.id) &&
          effect.fixtureIds.every((id) => !laserIds.has(id)),
      ),
    ).toBe(true);

    const burst = dropStrobes.find((effect) =>
      effect.fixtureIds.includes(beam.id),
    );
    expect(burst).toBeDefined();
    if (!burst) {
      return;
    }
    const flashesPerSecond = Math.max(1, burst.speed);
    const halfPeriod = 1 / (flashesPerSecond * 2);
    const openAt = burst.startSeconds + 0.012;
    const closedAt = burst.startSeconds + halfPeriod + 0.012;
    expect(closedAt).toBeLessThan(burst.startSeconds + burst.durationSeconds);
    const openState = evaluateShowAtTime(show, project.fixtures, openAt)[
      beam.id
    ];
    const closedState = evaluateShowAtTime(show, project.fixtures, closedAt)[
      beam.id
    ];
    expect(openState?.dimmer ?? 0).toBeGreaterThan(0.35);
    expect(closedState?.dimmer ?? 1).toBeLessThan(0.05);
    expect(openState?.strobe ?? 0).toBeGreaterThan(0.4);

    const muted = evaluateShowAtTime(show, project.fixtures, closedAt, {
      ...show.settings,
      strobeAmount: 0,
    })[beam.id];
    expect(muted?.dimmer ?? 0).toBeGreaterThan(0.2);
  });
});
