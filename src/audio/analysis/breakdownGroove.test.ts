import { extractBarFeatures } from "@/audio/analysis/bars";
import { extractFrameFeatures } from "@/audio/analysis/features";
import { breakdownGrooveSplit } from "@/audio/analysis/structure";
import { analyzePcm } from "@/audio/analysis/analyzePcm";
import { TEST_SAMPLE_RATE } from "@/audio/testFixtures";
import { describe, expect, it } from "vitest";

function createBreakdownGrooveBuildupTrack(): Float32Array {
  const sampleRate = TEST_SAMPLE_RATE;
  const bpm = 128;
  const interval = 60 / bpm;
  const durationSeconds = 56;
  const samples = new Float32Array(Math.floor(durationSeconds * sampleRate));
  const barInterval = interval * 4;

  const kickAt = (timeSeconds: number, amp: number) => {
    const start = Math.floor(timeSeconds * sampleRate);
    for (let index = 0; index < 1400 && start + index < samples.length; index += 1) {
      const env = Math.exp(-index / 200);
      samples[start + index] +=
        Math.sin((2 * Math.PI * 50 * index) / sampleRate) * env * amp;
    }
  };

  for (let beat = 0; beat * interval < durationSeconds; beat += 1) {
    const time = beat * interval;
    const bar = Math.floor(time / barInterval);
    let amp = 0.08;
    if (bar >= 6 && bar < 8) {
      amp = 0.02;
    } else if (bar >= 8 && bar < 12) {
      amp = 0.65;
    } else if (bar >= 12 && bar < 14) {
      amp = 0.22 + ((time % barInterval) / barInterval) * 0.35;
    } else if (bar >= 14 && bar < 16) {
      amp = 1.1;
    } else if (bar >= 16 && bar < 18) {
      amp = 0.04;
    } else if (bar >= 18 && bar < 22) {
      amp = 0.62;
    } else if (bar >= 22 && bar < 24) {
      amp = 0.25 + ((time % barInterval) / barInterval) * 0.3;
    } else if (bar >= 24) {
      amp = 1.05;
    } else if (bar >= 2) {
      amp = 0.35;
    }
    kickAt(time, amp);
  }

  return samples;
}

describe("breakdown and groove split", () => {
  it("splits sustained low bass recovery into break then groove before build-up", () => {
    const samples = createBreakdownGrooveBuildupTrack();
    const features = extractFrameFeatures(samples, TEST_SAMPLE_RATE);
    const durationSeconds = samples.length / TEST_SAMPLE_RATE;
    const analysis = analyzePcm({ samples, sampleRate: TEST_SAMPLE_RATE });
    const bars = extractBarFeatures({
      samples,
      sampleRate: TEST_SAMPLE_RATE,
      durationSeconds,
      originSeconds: analysis.beatGrid.originSeconds,
      intervalSeconds: analysis.beatGrid.intervalSeconds,
      features,
    });
    const lowRef = Math.max(...bars.map((bar) => bar.low), 1e-6);
    const drops = analysis.sections.filter((section) => section.kind === "drop");
    const buildups = analysis.sections.filter(
      (section) => section.kind === "build-up",
    );
    expect(drops.length).toBeGreaterThanOrEqual(1);
    expect(buildups.length).toBeGreaterThanOrEqual(1);
    const firstDrop = drops[0];
    const targetBuildup = buildups.at(-1);
    if (!firstDrop || !targetBuildup) {
      return;
    }
    const split = breakdownGrooveSplit(
      bars,
      firstDrop.endSeconds,
      targetBuildup.startSeconds,
      lowRef * 0.9,
    );
    expect(split.breakdown).toBeDefined();
    expect(split.groove).toBeDefined();
    if (!split.breakdown || !split.groove) {
      return;
    }
    expect(split.breakdown.endSeconds).toBeLessThanOrEqual(
      split.groove.startSeconds + 0.25,
    );
    expect(split.groove.endSeconds).toBeLessThanOrEqual(
      targetBuildup.startSeconds + 0.15,
    );
    expect(
      analysis.sections.some((section) => section.kind === "groove"),
    ).toBe(true);
  });
});