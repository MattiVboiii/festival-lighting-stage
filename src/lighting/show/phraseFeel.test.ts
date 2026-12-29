import type { AudioAnalysis } from "@/audio/types";
import { measurePhraseFeel, vocalOccupancy } from "@/lighting/show/phraseFeel";
import { describe, expect, it } from "vitest";

function curve(values: number[]) {
  return { hopSeconds: 0.5, values };
}

function analysisStub(
  overrides: Partial<AudioAnalysis> = {},
): AudioAnalysis {
  return {
    version: 4,
    musicGenre: "edm",
    analyzedAt: "2026-01-01T00:00:00.000Z",
    durationSeconds: 8,
    sampleRate: 44100,
    engine: {
      rhythm: "dsp-fallback",
      features: "dsp",
      vocals: "heuristic-dsp",
    },
    bpm: 120,
    bpmConfidence: 0.8,
    beats: [],
    beatGrid: { bpm: 120, originSeconds: 0, intervalSeconds: 0.5 },
    onsets: [],
    transients: [],
    rmsEnergy: curve([0.2, 0.2, 0.2, 0.2, 0.8, 0.8, 0.8, 0.8]),
    spectralEnergy: curve([0.2, 0.2, 0.2, 0.2, 0.7, 0.7, 0.7, 0.7]),
    lowFrequencyEnergy: curve([0.1, 0.1, 0.1, 0.1, 0.9, 0.9, 0.9, 0.9]),
    spectralFlux: curve([0.1, 0.15, 0.12, 0.14, 0.7, 0.65, 0.68, 0.66]),
    frequencyDistribution: { bandsHz: [], values: [] },
    dynamicIntensity: curve([0.2, 0.25, 0.22, 0.24, 0.85, 0.8, 0.82, 0.84]),
    soundEvents: [
      {
        id: "kick-a",
        timeSeconds: 2.1,
        durationSeconds: 0.08,
        soundClass: "kick",
        confidence: 0.9,
        source: "heuristic-dsp",
      },
      {
        id: "kick-b",
        timeSeconds: 2.6,
        durationSeconds: 0.08,
        soundClass: "kick",
        confidence: 0.9,
        source: "heuristic-dsp",
      },
    ],
    vocalRegions: [
      {
        startSeconds: 0.2,
        endSeconds: 1.6,
        confidence: 0.9,
        source: "heuristic-dsp",
      },
    ],
    sections: [],
    classificationCapabilities: [],
    notes: [],
    ...overrides,
  };
}

describe("phrase feel", () => {
  it("measures vocal occupancy from overlapping regions", () => {
    expect(
      vocalOccupancy(
        [
          {
            startSeconds: 1,
            endSeconds: 3,
            confidence: 1,
            source: "heuristic-dsp",
          },
        ],
        0,
        2,
      ),
    ).toBeGreaterThan(0.4);
  });

  it("reads energy, low end, and kick density from the analyzed window", () => {
    const analysis = analysisStub();
    const quiet = measurePhraseFeel(analysis, 0, 2);
    const loud = measurePhraseFeel(analysis, 2, 4);

    expect(loud.energy).toBeGreaterThan(quiet.energy);
    expect(loud.low).toBeGreaterThan(quiet.low);
    expect(loud.kickRate).toBeGreaterThan(quiet.kickRate);
    expect(quiet.vocal).toBeGreaterThan(loud.vocal);
  });
});
