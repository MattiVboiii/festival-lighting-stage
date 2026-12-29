import { analyzePcm } from "@/audio/analysis/analyzePcm";
import {
  createFestivalFormTrack,
  createGenreTrack,
  TEST_SAMPLE_RATE,
} from "@/audio/testFixtures";
import { createLightingProject } from "@/core/project/createProject";
import { generateLightingShow } from "@/lighting/show/generate";
import { songFingerprint } from "@/lighting/show/score/fingerprint";
import { DEFAULT_SHOW_SETTINGS } from "@/lighting/show/types";
import { describe, expect, it } from "vitest";

describe("song fingerprint", () => {
  it("is deterministic for the same analysis", () => {
    const analysis = analyzePcm({
      samples: createFestivalFormTrack(),
      sampleRate: TEST_SAMPLE_RATE,
    });
    expect(songFingerprint(analysis)).toBe(songFingerprint(analysis));
  });

  it("differs for songs with the same duration even when BPM is similar", () => {
    const first = analyzePcm({
      samples: createGenreTrack({ bpm: 128, durationSeconds: 32, dropStart: 16 }),
      sampleRate: TEST_SAMPLE_RATE,
    });
    const second = analyzePcm({
      samples: createGenreTrack({
        bpm: 128,
        durationSeconds: 32,
        dropStart: 20,
        hatRate: 4,
      }),
      sampleRate: TEST_SAMPLE_RATE,
    });
    expect(first.durationSeconds).toBeCloseTo(second.durationSeconds, 5);
    expect(songFingerprint(first)).not.toBe(songFingerprint(second));
  });

  it("changes choreography when the seed changes", () => {
    const project = createLightingProject("Seeded Show");
    const analysis = analyzePcm({
      samples: createFestivalFormTrack(),
      sampleRate: TEST_SAMPLE_RATE,
    });
    const first = generateLightingShow({
      analysis,
      fixtures: project.fixtures,
      groups: project.groups,
      settings: { ...DEFAULT_SHOW_SETTINGS, seed: 3 },
    });
    const second = generateLightingShow({
      analysis,
      fixtures: project.fixtures,
      groups: project.groups,
      settings: { ...DEFAULT_SHOW_SETTINGS, seed: 9 },
    });
    expect(first.songFingerprint).toBe(second.songFingerprint);
    expect(first.effects.map((effect) => `${effect.type}:${effect.phase}`)).not.toEqual(
      second.effects.map((effect) => `${effect.type}:${effect.phase}`),
    );
  });
});
