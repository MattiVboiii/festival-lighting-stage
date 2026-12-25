import { analyzePcm } from "@/audio/analysis/analyzePcm";
import { createHardDanceTrack, TEST_SAMPLE_RATE } from "@/audio/testFixtures";
import { describe, expect, it } from "vitest";

function createDoubleDropWithVocalMidTrack(): Float32Array {
  const sampleRate = TEST_SAMPLE_RATE;
  const durationSeconds = 40;
  const bpm = 150;
  const samples = new Float32Array(Math.floor(durationSeconds * sampleRate));
  const interval = 60 / bpm;

  for (let beat = 0; beat * interval < durationSeconds; beat += 1) {
    const time = beat * interval;
    const start = Math.floor(time * sampleRate);
    const inDropOne = time >= 4 && time < 12;
    const inDropTwo = time >= 18 && time < 30;
    const vocalish = time >= 18.4 && time < 19.4;
    const amp = inDropOne || inDropTwo ? 1.15 : vocalish ? 0.3 : 0.1;
    for (let index = 0; index < 1600 && start + index < samples.length; index += 1) {
      const env = Math.exp(-index / 220);
      samples[start + index] +=
        Math.sin((2 * Math.PI * 48 * index) / sampleRate) * env * amp * 1.2;
      if (inDropOne || inDropTwo) {
        samples[start + index] +=
          Math.sign(Math.sin((2 * Math.PI * 48 * index) / sampleRate)) *
          env *
          amp *
          0.35;
      }
      if (beat % 2 === 0) {
        samples[start + index] +=
          Math.sin((2 * Math.PI * 420 * index) / sampleRate) *
          env *
          amp *
          (vocalish ? 0.45 : 0.08);
      }
    }
  }

  return samples;
}

describe("structure assembly", () => {
  it("never labels a second drop as a verse when vocals sit in the kick groove", () => {
    const analysis = analyzePcm({
      samples: createDoubleDropWithVocalMidTrack(),
      sampleRate: TEST_SAMPLE_RATE,
    });
    const drops = analysis.sections.filter((section) => section.kind === "drop");
    expect(drops.length).toBeGreaterThanOrEqual(2);
    const secondDrop = drops[1];
    expect(secondDrop).toBeDefined();
    if (!secondDrop) {
      return;
    }
    const overlapped = analysis.sections.find(
      (section) =>
        section.kind === "verse" &&
        section.startSeconds < secondDrop.endSeconds - 0.2 &&
        section.endSeconds > secondDrop.startSeconds + 0.2,
    );
    expect(overlapped).toBeUndefined();
    expect(
      analysis.vocalRegions.every(
        (region) =>
          !(
            region.startSeconds >= secondDrop.startSeconds - 0.05 &&
            region.endSeconds <= secondDrop.endSeconds + 0.05
          ),
      ),
    ).toBe(true);
  });

  it("keeps hard-dance energy in a drop section", () => {
    const analysis = analyzePcm({
      samples: createHardDanceTrack(),
      sampleRate: TEST_SAMPLE_RATE,
    });
    expect(analysis.sections.some((section) => section.kind === "drop")).toBe(
      true,
    );
  });
});