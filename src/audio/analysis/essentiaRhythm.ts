import type { RhythmEstimate } from "@/audio/types";

interface EssentiaLike {
  arrayToVector: (input: Float32Array) => { delete: () => void };
  vectorToArray: (input: unknown) => Float32Array;
  RhythmExtractor2013: (
    signal: unknown,
    maxTempo?: number,
    method?: string,
    minTempo?: number,
  ) => {
    bpm: number;
    ticks: unknown;
    confidence: number;
  };
  OnsetRate: (signal: unknown) => {
    onsets: unknown;
    onsetRate: number;
  };
}

export function rhythmFromEssentia(essentia: EssentiaLike, samples: Float32Array): RhythmEstimate {
  const signal = essentia.arrayToVector(samples);
  try {
    const rhythm = essentia.RhythmExtractor2013(signal, 208, "multifeature", 40);
    const onsets = essentia.OnsetRate(signal);
    return {
      bpm: rhythm.bpm,
      bpmConfidence: rhythm.confidence,
      beats: Array.from(essentia.vectorToArray(rhythm.ticks)),
      onsets: Array.from(essentia.vectorToArray(onsets.onsets)),
      engine: "essentia.js",
    };
  } finally {
    signal.delete();
  }
}
