import {
  detectBuildupRanges,
  detectDropRanges,
  extractBarFeatures,
} from "@/audio/analysis/bars";
import { extractFrameFeatures } from "@/audio/analysis/features";
import {
  estimateRhythmFromFeatures,
  kickAlignedEnvelope,
  refineBeatGrid,
  resolveTempo,
} from "@/audio/analysis/rhythm";
import {
  createFestivalFormTrack,
  createHardDanceTrack,
  TEST_SAMPLE_RATE,
} from "@/audio/testFixtures";
import { describe, expect, it } from "vitest";

function barsForSamples(samples: Float32Array) {
  const durationSeconds = samples.length / TEST_SAMPLE_RATE;
  const features = extractFrameFeatures(samples, TEST_SAMPLE_RATE);
  const rhythm = resolveTempo({
    features,
    durationSeconds,
    rhythm: estimateRhythmFromFeatures(features),
  });
  const grid = refineBeatGrid({
    bpm: rhythm.bpm,
    beats: rhythm.beats,
    durationSeconds,
    onsetEnvelope: kickAlignedEnvelope(features),
    times: features.times,
  });
  return {
    bars: extractBarFeatures({
      samples,
      sampleRate: TEST_SAMPLE_RATE,
      durationSeconds,
      originSeconds: grid.originSeconds,
      intervalSeconds: grid.intervalSeconds,
      features,
    }),
    beats: grid.beats,
    durationSeconds,
  };
}

describe("bar structure detection", () => {
  it("separates a sustained drop from quieter intro and outro", () => {
    const { bars, beats, durationSeconds } = barsForSamples(createHardDanceTrack());
    const drops = detectDropRanges(bars, { durationSeconds, beats });
    expect(drops.length).toBeGreaterThan(0);
    const main = drops[0];
    expect(main?.startSeconds ?? 0).toBeGreaterThan(6);
    expect(main?.startSeconds ?? 99).toBeLessThan(11);
    expect(main?.endSeconds ?? 0).toBeGreaterThan(18);
  });

  it("ends each buildup at the following drop", () => {
    const { bars, durationSeconds } = barsForSamples(createFestivalFormTrack());
    const drops = detectDropRanges(bars, { durationSeconds });
    const buildups = detectBuildupRanges(bars, drops, durationSeconds);
    expect(drops.length).toBeGreaterThan(0);
    expect(buildups.length).toBe(drops.length);
    buildups.forEach((buildup, index) => {
      const drop = drops[index];
      expect(drop).toBeDefined();
      if (!drop) {
        return;
      }
      expect(buildup.endSeconds).toBeCloseTo(drop.startSeconds, 0.8);
      expect(buildup.endSeconds - buildup.startSeconds).toBeGreaterThan(2.5);
    });
  });
});