import type { AudioAnalysis } from "@/audio/types";
import { clamp01 } from "@/core/math";
import { averageShowCurve } from "@/lighting/show/beatSync";

export interface PhraseFeel {
  energy: number;
  low: number;
  flux: number;
  vocal: number;
  kickRate: number;
  hatRate: number;
  snareRate: number;
  density: number;
}

function overlapSeconds(
  startSeconds: number,
  endSeconds: number,
  rangeStart: number,
  rangeEnd: number,
): number {
  return Math.max(0, Math.min(endSeconds, rangeEnd) - Math.max(startSeconds, rangeStart));
}

function eventRate(
  times: readonly number[],
  startSeconds: number,
  endSeconds: number,
  expectedPerSecond: number,
): number {
  const duration = Math.max(0.05, endSeconds - startSeconds);
  const count = times.filter(
    (time) => time >= startSeconds && time < endSeconds,
  ).length;
  const expected = Math.max(0.25, duration * expectedPerSecond);
  return clamp01(count / expected);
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

export function measurePhraseFeel(
  analysis: AudioAnalysis,
  startSeconds: number,
  endSeconds: number,
): PhraseFeel {
  const energyCurve =
    analysis.dynamicIntensity.values.length > 0
      ? analysis.dynamicIntensity
      : analysis.rmsEnergy;
  const bpm = analysis.bpm > 0 ? analysis.bpm : 120;
  const beatsPerSecond = bpm / 60;
  const kicks = analysis.soundEvents
    .filter((event) => event.soundClass === "kick")
    .map((event) => event.timeSeconds);
  const hats = analysis.soundEvents
    .filter((event) => event.soundClass === "hihat")
    .map((event) => event.timeSeconds);
  const snares = analysis.soundEvents
    .filter((event) => event.soundClass === "snare")
    .map((event) => event.timeSeconds);
  const energy = averageShowCurve(energyCurve, startSeconds, endSeconds);
  const low = averageShowCurve(
    analysis.lowFrequencyEnergy,
    startSeconds,
    endSeconds,
  );
  const flux = averageShowCurve(analysis.spectralFlux, startSeconds, endSeconds);
  const vocal = vocalOccupancy(analysis.vocalRegions, startSeconds, endSeconds);
  const kickRate = eventRate(kicks, startSeconds, endSeconds, beatsPerSecond);
  const hatRate = eventRate(hats, startSeconds, endSeconds, beatsPerSecond * 2);
  const snareRate = eventRate(snares, startSeconds, endSeconds, beatsPerSecond / 2);

  return {
    energy,
    low,
    flux,
    vocal,
    kickRate,
    hatRate,
    snareRate,
    density: clamp01(energy * 0.45 + low * 0.25 + kickRate * 0.2 + flux * 0.1),
  };
}
