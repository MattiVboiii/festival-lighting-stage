import { analyzePcm } from "@/audio/analysis/analyzePcm";
import type { BarFeatures } from "@/audio/analysis/bars";
import {
  assembleSongSections,
  dropsAlignedToBuildups,
  filterMajorDropRanges,
} from "@/audio/analysis/structure";
import { createHardDanceTrack, TEST_SAMPLE_RATE } from "@/audio/testFixtures";
import { describe, expect, it } from "vitest";

function loudBar(index: number, startSeconds: number): BarFeatures {
  return {
    index,
    startSeconds,
    endSeconds: startSeconds + 2,
    rms: 0.82,
    rmsDb: -7.2,
    crest: 2.3,
    low: 0.9,
    lowMid: 0.5,
    high: 0.6,
    flux: 1,
    onset: 1.6,
    vocal: 0,
    slope: 0,
  };
}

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
    for (
      let index = 0;
      index < 1600 && start + index < samples.length;
      index += 1
    ) {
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
    const drops = analysis.sections.filter(
      (section) => section.kind === "drop",
    );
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

  it("keeps the longest drop that shares a buildup landing", () => {
    const aligned = dropsAlignedToBuildups(
      [{ startSeconds: 40, endSeconds: 52 }],
      [
        { startSeconds: 52, endSeconds: 68 },
        { startSeconds: 52, endSeconds: 92 },
      ],
    );
    expect(aligned).toEqual([{ startSeconds: 52, endSeconds: 92 }]);
  });

  it("keeps a long opening groove even when later drops have build-ups", () => {
    const bars = Array.from({ length: 48 }, (_, index) =>
      loudBar(index, index * 2),
    );
    const kept = filterMajorDropRanges(
      bars,
      [
        { startSeconds: 0, endSeconds: 28 },
        { startSeconds: 52, endSeconds: 68 },
        { startSeconds: 52, endSeconds: 92 },
      ],
      [{ startSeconds: 40, endSeconds: 52 }],
    );
    expect(kept.some((range) => range.startSeconds < 1)).toBe(true);
    expect(
      kept.some(
        (range) =>
          Math.abs(range.startSeconds - 52) < 0.1 && range.endSeconds > 90,
      ),
    ).toBe(true);
  });

  it("labels a mix-in peak without a build-up as groove and later landings as drops", () => {
    const bars = Array.from({ length: 40 }, (_, index) =>
      loudBar(index, index * 2),
    );
    const sections = assembleSongSections({
      durationSeconds: 80,
      bars,
      dropRanges: [
        { startSeconds: 0.4, endSeconds: 28 },
        { startSeconds: 52, endSeconds: 76 },
      ],
      buildupRanges: [{ startSeconds: 40, endSeconds: 52 }],
      vocalRegions: [],
      silenceStart: null,
    });
    expect(
      sections.some(
        (section) => section.kind === "groove" && section.startSeconds < 1,
      ),
    ).toBe(true);
    expect(
      sections.some(
        (section) =>
          section.kind === "drop" && Math.abs(section.startSeconds - 52) < 0.2,
      ),
    ).toBe(true);
    expect(
      sections.some(
        (section) => section.kind === "drop" && section.startSeconds < 1,
      ),
    ).toBe(false);
  });
});
