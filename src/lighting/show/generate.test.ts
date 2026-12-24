import { describe, expect, it } from "vitest";
import { analyzePcm } from "@/audio/analysis/analyzePcm";
import { createStructuredTrack, TEST_SAMPLE_RATE } from "@/audio/testFixtures";
import { createLightingProject } from "@/core/project/createProject";
import { generateProjectShow } from "@/core/project/showMutations";
import { deserializeProject, serializeProject } from "@/core/project/serialize";
import { assignShowFixtureGroups } from "@/lighting/show/assignGroups";
import { evaluateShowAtTime } from "@/lighting/show/evaluate";
import { generateLightingShow } from "@/lighting/show/generate";
import { DEFAULT_SHOW_SETTINGS } from "@/lighting/show/types";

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
    const assignments = assignShowFixtureGroups(project.fixtures, project.groups);
    const roles = assignments.map((entry) => entry.role);

    expect(roles).toContain("rear-beams");
    expect(roles).toContain("front-moving-heads");
    expect(roles).toContain("wash");
    expect(roles).toContain("blinders");
    expect(assignments.reduce((sum, entry) => sum + entry.fixtureIds.length, 0)).toBe(
      project.fixtures.length,
    );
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

    expect(first.effects.map((effect) => effect.type)).toEqual(second.effects.map((effect) => effect.type));
    expect(first.effects.map((effect) => effect.startSeconds)).toEqual(
      second.effects.map((effect) => effect.startSeconds),
    );
    expect(first.effects.map((effect) => effect.phase)).toEqual(second.effects.map((effect) => effect.phase));
    expect(first.effects.map((effect) => effect.type + effect.phase)).not.toEqual(
      third.effects.map((effect) => effect.type + effect.phase),
    );
    expect(first.effects.length).toBeGreaterThan(8);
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

  it("serializes and restores analysis and generated show data", () => {
    const project = analyzedProject();
    const withShow = generateProjectShow(project, { ...DEFAULT_SHOW_SETTINGS, seed: 11 });
    const restored = deserializeProject(serializeProject(withShow));

    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }

    expect(restored.project.analysis?.bpm).toBe(withShow.analysis?.bpm);
    expect(restored.project.show.generated?.seed).toBe(11);
    expect(restored.project.show.generated?.effects.length).toBe(withShow.show.generated?.effects.length);
  });
});
