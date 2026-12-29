import { detectMusicGenre } from "@/audio/analysis/genre";
import type { BarFeatures } from "@/audio/analysis/bars";
import { describe, expect, it } from "vitest";

function bar(index: number, overrides: Partial<BarFeatures> = {}): BarFeatures {
  return {
    index,
    startSeconds: index * 2,
    endSeconds: index * 2 + 2,
    rms: 0.5,
    rmsDb: -12,
    crest: 4,
    low: 0.4,
    lowMid: 0.3,
    high: 0.2,
    flux: 1,
    onset: 2,
    vocal: 0,
    slope: 0,
    ...overrides,
  };
}

describe("detectMusicGenre", () => {
  it("classifies slow backbeat material as hip-hop", () => {
    const bars = Array.from({ length: 32 }, (_, index) =>
      bar(index, { low: 0.5, onset: 1.8 }),
    );
    const beatTimes = Array.from({ length: 64 }, (_, index) => index * 0.68);
    const snares = beatTimes
      .filter((_, index) => index % 4 === 1 || index % 4 === 3)
      .map((timeSeconds) => ({
        id: "s",
        timeSeconds,
        durationSeconds: 0.1,
        soundClass: "snare" as const,
        confidence: 0.8,
        source: "heuristic-dsp" as const,
      }));
    const genre = detectMusicGenre({
      bpm: 88,
      bars,
      soundEvents: snares,
      beatTimes,
      beatPeriodSeconds: 0.68,
      dropRanges: [],
      buildupRanges: [],
      vocalRegions: [],
    });
    expect(genre).toBe("hiphop");
  });
});