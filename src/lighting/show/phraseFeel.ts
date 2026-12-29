import type { AudioAnalysis } from "@/audio/types";
import { clamp01 } from "@/core/math";
import {
  buildMusicalScore,
  measureScorePhrase,
  type MusicalScore,
} from "@/lighting/show/score/features";
import type { PhraseEnergyShape } from "@/lighting/show/types";

const scoreCache = new WeakMap<AudioAnalysis, MusicalScore>();

export function scoreForAnalysis(analysis: AudioAnalysis): MusicalScore {
  const cached = scoreCache.get(analysis);
  if (cached) {
    return cached;
  }
  const score = buildMusicalScore(analysis);
  scoreCache.set(analysis, score);
  return score;
}

export interface PhraseFeel {
  energy: number;
  low: number;
  flux: number;
  vocal: number;
  kickRate: number;
  hatRate: number;
  snareRate: number;
  density: number;
  energySlope?: number;
  energyVariance?: number;
  lowChange?: number;
  rhythmicDensity?: number;
  transientDensity?: number;
  peak?: number;
  novelty?: number;
  shape?: PhraseEnergyShape;
}

function overlapSeconds(
  startSeconds: number,
  endSeconds: number,
  rangeStart: number,
  rangeEnd: number,
): number {
  return Math.max(0, Math.min(endSeconds, rangeEnd) - Math.max(startSeconds, rangeStart));
}

export function vocalOccupancy(
  regions: AudioAnalysis["vocalRegions"],
  startSeconds: number,
  endSeconds: number,
): number {
  const duration = Math.max(0.05, endSeconds - startSeconds);
  const covered = regions.reduce(
    (sum, region) =>
      sum +
      overlapSeconds(
        startSeconds,
        endSeconds,
        region.startSeconds,
        region.endSeconds,
      ) *
        clamp01(0.45 + region.confidence * 0.55),
    0,
  );
  return clamp01(covered / duration);
}

export function completePhraseFeel(feel: PhraseFeel): Required<PhraseFeel> {
  return {
    ...feel,
    energySlope: feel.energySlope ?? 0,
    energyVariance: feel.energyVariance ?? 0.1,
    lowChange: feel.lowChange ?? 0,
    rhythmicDensity: feel.rhythmicDensity ?? feel.density,
    transientDensity: feel.transientDensity ?? feel.flux,
    peak: feel.peak ?? feel.energy,
    novelty: feel.novelty ?? 0.2,
    shape: feel.shape ?? "steady",
  };
}

export function measurePhraseFeel(
  analysis: AudioAnalysis,
  startSeconds: number,
  endSeconds: number,
): PhraseFeel {
  return measureScorePhrase(
    analysis,
    scoreForAnalysis(analysis),
    startSeconds,
    endSeconds,
  );
}
