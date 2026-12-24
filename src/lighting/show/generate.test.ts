import { analyzePcm } from "@/audio/analysis/analyzePcm";
import { createStructuredTrack, TEST_SAMPLE_RATE } from "@/audio/testFixtures";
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
        effect.type === "circle" ||
        effect.type === "fan" ||
        effect.type === "sweep" ||
        effect.type === "wave" ||
        effect.type === "tilt-wave",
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
        groups: withShow.groups.filter(
          (group) => group.name !== "Lasers",
        ),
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
