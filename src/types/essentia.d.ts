declare module "essentia.js" {
  export const EssentiaWASM: unknown;
  export class Essentia {
    constructor(EssentiaWASM: unknown, isDebug?: boolean);
    version: string;
    arrayToVector(input: Float32Array): { delete: () => void };
    vectorToArray(input: unknown): Float32Array;
    RhythmExtractor2013(
      signal: unknown,
      maxTempo?: number,
      method?: string,
      minTempo?: number,
    ): { bpm: number; ticks: unknown; confidence: number };
    OnsetRate(signal: unknown): { onsets: unknown; onsetRate: number };
  }
}
