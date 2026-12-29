import { analyzePcm } from "@/audio/analysis/analyzePcm";
import { createFestivalFormTrack, TEST_SAMPLE_RATE } from "@/audio/testFixtures";
import { createLightingProject } from "@/core/project/createProject";
import {
  ACCENT_COOLDOWN_SECONDS,
  MAX_STROBE_HZ,
  overlappingStrobeRate,
} from "@/lighting/show/compose/accents";
import { generateLightingShow } from "@/lighting/show/generate";
import { DEFAULT_SHOW_SETTINGS } from "@/lighting/show/types";
import { describe, expect, it } from "vitest";

describe("event accents", () => {
  it("does not flash every kick and keeps accent cooldowns", () => {
    const project = createLightingProject("Accent Budget");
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
    const kicks = show.kickTimes ?? [];
    const accents = show.effects.filter(
      (effect) => effect.type === "pulse" || effect.type === "impact",
    );
    expect(kicks.length).toBeGreaterThan(8);
    expect(accents.length).toBeLessThan(kicks.length);
    const accentTimes = (show.phrases ?? [])
      .flatMap((phrase) => phrase.accents)
      .filter((accent) => accent.kind === "kick" || accent.kind === "snare")
      .map((accent) => accent.timeSeconds)
      .sort((a, b) => a - b);
    for (let index = 1; index < accentTimes.length; index += 1) {
      const previous = accentTimes[index - 1] ?? 0;
      const current = accentTimes[index] ?? 0;
      expect(current - previous).toBeGreaterThanOrEqual(ACCENT_COOLDOWN_SECONDS - 0.02);
    }
  });

  it("keeps strobe bursts within the configured rate limit", () => {
    const project = createLightingProject("Strobe Limit");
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
    const strobes = show.effects.filter((effect) => effect.type === "strobe-burst");
    expect(strobes.length).toBeGreaterThan(0);
    expect(strobes.every((effect) => effect.speed <= MAX_STROBE_HZ)).toBe(true);
    const drop = analysis.sections.find((section) => section.kind === "drop");
    expect(drop).toBeDefined();
    if (!drop) {
      return;
    }
    const mid = drop.startSeconds + 0.4;
    expect(overlappingStrobeRate(show.effects, mid)).toBeLessThanOrEqual(MAX_STROBE_HZ);
    const lowConfidence = analysis.soundEvents.filter(
      (event) => event.soundClass === "kick" && event.confidence < 0.4,
    );
    const lowConfidenceHits = lowConfidence.filter((event) =>
      accentsNear(show.effects, event.timeSeconds),
    );
    expect(lowConfidenceHits.length).toBe(0);
  });
});

function accentsNear(
  effects: ReturnType<typeof generateLightingShow>["effects"],
  timeSeconds: number,
): boolean {
  return effects.some(
    (effect) =>
      (effect.type === "pulse" || effect.type === "impact") &&
      Math.abs(effect.startSeconds - timeSeconds) < 0.05,
  );
}
