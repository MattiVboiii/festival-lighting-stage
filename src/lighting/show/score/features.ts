import type { AudioAnalysis, EnergyCurve, SoundEvent } from "@/audio/types";
import { clamp01 } from "@/core/math";
import {
  averageShowCurve,
  beatTimesFromAnalysis,
  sampleShowCurve,
} from "@/lighting/show/beatSync";
import { vocalOccupancy } from "@/lighting/show/phraseFeel";
import type {
  PhraseEnergyShape,
  ShowEnergyCurve,
  ShowPhraseFeatures,
} from "@/lighting/show/types";

export interface TrackNormalization {
  energyLow: number;
  energyHigh: number;
  lowLow: number;
  lowHigh: number;
  fluxLow: number;
  fluxHigh: number;
  rmsLow: number;
  rmsHigh: number;
}

export interface BeatFeature {
  timeSeconds: number;
  energy: number;
  low: number;
  flux: number;
  kick: number;
  snare: number;
  hat: number;
}

export interface BarFeature {
  startSeconds: number;
  endSeconds: number;
  energy: number;
  low: number;
  flux: number;
  slope: number;
  novelty: number;
}

export interface SectionFeature {
  kind: AudioAnalysis["sections"][number]["kind"];
  startSeconds: number;
  endSeconds: number;
  energy: number;
  density: number;
  vocal: number;
  novelty: number;
}

export interface MusicalScore {
  normalization: TrackNormalization;
  beats: BeatFeature[];
  bars: BarFeature[];
  sections: SectionFeature[];
  energy: ShowEnergyCurve;
  low: ShowEnergyCurve;
  flux: ShowEnergyCurve;
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.round((sorted.length - 1) * p)),
  );
  return sorted[index] ?? 0;
}

function normalizeValue(value: number, low: number, high: number): number {
  const span = Math.max(0.04, high - low);
  return clamp01((value - low) / span);
}

function normalizeCurve(
  curve: EnergyCurve,
  low: number,
  high: number,
): ShowEnergyCurve {
  return {
    hopSeconds: curve.hopSeconds,
    values: curve.values.map((value) => normalizeValue(value, low, high)),
  };
}

function eventStrength(
  events: readonly SoundEvent[],
  timeSeconds: number,
  windowSeconds: number,
): number {
  let best = 0;
  for (const event of events) {
    const delta = Math.abs(event.timeSeconds - timeSeconds);
    if (delta <= windowSeconds) {
      best = Math.max(best, clamp01(event.confidence) * (1 - delta / windowSeconds));
    }
  }
  return best;
}

function eventRate(
  events: readonly SoundEvent[],
  startSeconds: number,
  endSeconds: number,
  expectedPerSecond: number,
): number {
  const duration = Math.max(0.05, endSeconds - startSeconds);
  const count = events.reduce((sum, event) => {
    if (event.timeSeconds < startSeconds || event.timeSeconds >= endSeconds) {
      return sum;
    }
    return sum + clamp01(0.35 + event.confidence * 0.65);
  }, 0);
  const expected = Math.max(0.25, duration * expectedPerSecond);
  return clamp01(count / expected);
}

function curveStats(
  curve: ShowEnergyCurve,
  startSeconds: number,
  endSeconds: number,
): { mean: number; start: number; end: number; variance: number; peak: number; slope: number } {
  if (curve.values.length === 0 || curve.hopSeconds <= 0) {
    return { mean: 0.5, start: 0.5, end: 0.5, variance: 0, peak: 0.5, slope: 0 };
  }
  const start = Math.max(0, Math.floor(startSeconds / curve.hopSeconds));
  const end = Math.min(
    curve.values.length,
    Math.ceil(endSeconds / curve.hopSeconds),
  );
  if (end <= start) {
    const value = sampleShowCurve(curve, startSeconds);
    return { mean: value, start: value, end: value, variance: 0, peak: value, slope: 0 };
  }
  let sum = 0;
  let peak = 0;
  const samples: number[] = [];
  for (let index = start; index < end; index += 1) {
    const value = curve.values[index] ?? 0;
    samples.push(value);
    sum += value;
    peak = Math.max(peak, value);
  }
  const mean = sum / samples.length;
  const variance =
    samples.reduce((total, value) => total + (value - mean) ** 2, 0) /
    samples.length;
  const third = Math.max(1, Math.floor(samples.length / 3));
  const head =
    samples.slice(0, third).reduce((total, value) => total + value, 0) / third;
  const tail =
    samples.slice(-third).reduce((total, value) => total + value, 0) / third;
  return {
    mean: clamp01(mean),
    start: clamp01(head),
    end: clamp01(tail),
    variance: clamp01(Math.sqrt(variance) * 2.2),
    peak: clamp01(peak),
    slope: clamp01((tail - head + 1) / 2) * 2 - 1,
  };
}

export function classifyEnergyShape(
  start: number,
  end: number,
  peak: number,
  mean: number,
  variance: number,
): PhraseEnergyShape {
  if (mean < 0.22 && peak < 0.55) {
    return "sparse";
  }
  if (
    mean >= 0.28 &&
    peak > mean + 0.22 &&
    peak > start + 0.18 &&
    peak > end + 0.18
  ) {
    return "impact";
  }
  if (end - start > 0.16) {
    return "building";
  }
  if (start - end > 0.16) {
    return "decaying";
  }
  if (variance < 0.12) {
    return "steady";
  }
  return "steady";
}

export function buildTrackNormalization(analysis: AudioAnalysis): TrackNormalization {
  const energy =
    analysis.dynamicIntensity.values.length > 0
      ? analysis.dynamicIntensity.values
      : analysis.rmsEnergy.values;
  return {
    energyLow: percentile(energy, 0.08),
    energyHigh: percentile(energy, 0.94),
    lowLow: percentile(analysis.lowFrequencyEnergy.values, 0.08),
    lowHigh: percentile(analysis.lowFrequencyEnergy.values, 0.94),
    fluxLow: percentile(analysis.spectralFlux.values, 0.08),
    fluxHigh: percentile(analysis.spectralFlux.values, 0.94),
    rmsLow: percentile(analysis.rmsEnergy.values, 0.08),
    rmsHigh: percentile(analysis.rmsEnergy.values, 0.94),
  };
}

export function buildMusicalScore(analysis: AudioAnalysis): MusicalScore {
  const normalization = buildTrackNormalization(analysis);
  const energySource =
    analysis.dynamicIntensity.values.length > 0
      ? analysis.dynamicIntensity
      : analysis.rmsEnergy;
  const energy = normalizeCurve(
    energySource,
    normalization.energyLow,
    normalization.energyHigh,
  );
  const low = normalizeCurve(
    analysis.lowFrequencyEnergy,
    normalization.lowLow,
    normalization.lowHigh,
  );
  const flux = normalizeCurve(
    analysis.spectralFlux,
    normalization.fluxLow,
    normalization.fluxHigh,
  );
  const beatTimes = beatTimesFromAnalysis(analysis);
  const kicks = analysis.soundEvents.filter((event) => event.soundClass === "kick");
  const snares = analysis.soundEvents.filter((event) => event.soundClass === "snare");
  const hats = analysis.soundEvents.filter((event) => event.soundClass === "hihat");
  const beats: BeatFeature[] = beatTimes.map((timeSeconds) => ({
    timeSeconds,
    energy: sampleShowCurve(energy, timeSeconds),
    low: sampleShowCurve(low, timeSeconds),
    flux: sampleShowCurve(flux, timeSeconds),
    kick: eventStrength(kicks, timeSeconds, 0.07),
    snare: eventStrength(snares, timeSeconds, 0.07),
    hat: eventStrength(hats, timeSeconds, 0.05),
  }));

  const interval =
    analysis.beatGrid.intervalSeconds > 0
      ? analysis.beatGrid.intervalSeconds
      : analysis.bpm > 0
        ? 60 / analysis.bpm
        : 0.5;
  const barSeconds = interval * 4;
  const bars: BarFeature[] = [];
  for (
    let startSeconds = 0;
    startSeconds < analysis.durationSeconds - 0.02;
    startSeconds += barSeconds
  ) {
    const endSeconds = Math.min(analysis.durationSeconds, startSeconds + barSeconds);
    const stats = curveStats(energy, startSeconds, endSeconds);
    const previous = bars.at(-1);
    bars.push({
      startSeconds,
      endSeconds,
      energy: stats.mean,
      low: averageShowCurve(low, startSeconds, endSeconds),
      flux: averageShowCurve(flux, startSeconds, endSeconds),
      slope: stats.slope,
      novelty: previous
        ? clamp01(
            Math.abs(stats.mean - previous.energy) * 1.4 +
              Math.abs(averageShowCurve(low, startSeconds, endSeconds) - previous.low),
          )
        : 0,
    });
  }

  const sections: SectionFeature[] = analysis.sections.map((section) => {
    const feel = measureWindowFeatures(
      analysis,
      { energy, low, flux, kicks, snares, hats },
      section.startSeconds,
      section.endSeconds,
    );
    return {
      kind: section.kind,
      startSeconds: section.startSeconds,
      endSeconds: section.endSeconds,
      energy: feel.energy,
      density: feel.density,
      vocal: feel.vocal,
      novelty: feel.novelty,
    };
  });

  return { normalization, beats, bars, sections, energy, low, flux };
}

function measureWindowFeatures(
  analysis: AudioAnalysis,
  score: {
    energy: ShowEnergyCurve;
    low: ShowEnergyCurve;
    flux: ShowEnergyCurve;
    kicks: SoundEvent[];
    snares: SoundEvent[];
    hats: SoundEvent[];
  },
  startSeconds: number,
  endSeconds: number,
): ShowPhraseFeatures {
  const bpm = analysis.bpm > 0 ? analysis.bpm : 120;
  const beatsPerSecond = bpm / 60;
  const energyStats = curveStats(score.energy, startSeconds, endSeconds);
  const lowStart = sampleShowCurve(score.low, startSeconds);
  const lowEnd = sampleShowCurve(score.low, Math.max(startSeconds, endSeconds - 0.02));
  const vocal = vocalOccupancy(analysis.vocalRegions, startSeconds, endSeconds);
  const kickRate = eventRate(score.kicks, startSeconds, endSeconds, beatsPerSecond);
  const hatRate = eventRate(score.hats, startSeconds, endSeconds, beatsPerSecond * 2);
  const snareRate = eventRate(score.snares, startSeconds, endSeconds, beatsPerSecond / 2);
  const transients = analysis.transients.filter(
    (event) => event.timeSeconds >= startSeconds && event.timeSeconds < endSeconds,
  );
  const duration = Math.max(0.05, endSeconds - startSeconds);
  const transientDensity = clamp01(
    transients.reduce((sum, event) => sum + clamp01(event.strength), 0) /
      Math.max(1, duration * beatsPerSecond * 1.6),
  );
  const flux = averageShowCurve(score.flux, startSeconds, endSeconds);
  const low = averageShowCurve(score.low, startSeconds, endSeconds);
  const rhythmicDensity = clamp01(
    kickRate * 0.4 + snareRate * 0.25 + hatRate * 0.2 + transientDensity * 0.15,
  );
  const novelty = clamp01(
    Math.abs(energyStats.slope) * 0.45 +
      energyStats.variance * 0.3 +
      Math.abs(lowEnd - lowStart) * 0.25,
  );
  const energy = clamp01(
    energyStats.mean * 0.42 + energyStats.peak * 0.28 + low * 0.3,
  );
  return {
    energy,
    low,
    flux,
    vocal,
    kickRate,
    hatRate,
    snareRate,
    density: clamp01(
      energyStats.mean * 0.4 +
        averageShowCurve(score.low, startSeconds, endSeconds) * 0.22 +
        kickRate * 0.2 +
        flux * 0.1 +
        rhythmicDensity * 0.08,
    ),
    energySlope: energyStats.slope,
    energyVariance: energyStats.variance,
    lowChange: clamp01((lowEnd - lowStart + 1) / 2) * 2 - 1,
    rhythmicDensity,
    transientDensity,
    peak: energyStats.peak,
    novelty,
    shape: classifyEnergyShape(
      energyStats.start,
      energyStats.end,
      energyStats.peak,
      energyStats.mean,
      energyStats.variance,
    ),
  };
}

export function measureScorePhrase(
  analysis: AudioAnalysis,
  score: MusicalScore,
  startSeconds: number,
  endSeconds: number,
): ShowPhraseFeatures {
  return measureWindowFeatures(
    analysis,
    {
      energy: score.energy,
      low: score.low,
      flux: score.flux,
      kicks: analysis.soundEvents.filter((event) => event.soundClass === "kick"),
      snares: analysis.soundEvents.filter((event) => event.soundClass === "snare"),
      hats: analysis.soundEvents.filter((event) => event.soundClass === "hihat"),
    },
    startSeconds,
    endSeconds,
  );
}
