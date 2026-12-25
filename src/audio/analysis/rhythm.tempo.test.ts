import { analyzePcm } from "@/audio/analysis/analyzePcm";
import { createClickTrack, TEST_SAMPLE_RATE } from "@/audio/testFixtures";
import { describe, expect, it } from "vitest";

describe("tempo refinement", () => {
  it(
    "locks steady click tracks within 0.2 BPM at techno and hard-techno tempos",
    () => {
      for (const bpm of [128, 161.5]) {
        const samples = createClickTrack({
          bpm,
          durationSeconds: 32,
          sampleRate: TEST_SAMPLE_RATE,
        });
        const analysis = analyzePcm({ samples, sampleRate: TEST_SAMPLE_RATE });
        expect(Math.abs(analysis.bpm - bpm)).toBeLessThan(0.2);
      }
    },
    20000,
  );
});