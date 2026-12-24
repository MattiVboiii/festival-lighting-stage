import type { FrameFeatures } from "@/audio/analysis/features";
import { maxValue } from "@/core/math";
import type { RhythmEstimate, TransientEvent } from "@/audio/types";

function median(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2
    : (sorted[mid] ?? 0);
}

export function pickPeaks(
  values: number[],
  times: number[],
  thresholdScale: number,
  minIntervalSeconds: number,
): TransientEvent[] {
  const floor = median(values) * thresholdScale;
  const peaks: TransientEvent[] = [];

  for (let index = 1; index < values.length - 1; index += 1) {
    const value = values[index] ?? 0;
    if (value < floor) {
      continue;
    }
    if (value < (values[index - 1] ?? 0) || value < (values[index + 1] ?? 0)) {
      continue;
    }
    const timeSeconds = times[index] ?? 0;
    const previous = peaks.at(-1);
    if (previous && timeSeconds - previous.timeSeconds < minIntervalSeconds) {
      if (value > previous.strength) {
        peaks[peaks.length - 1] = { timeSeconds, strength: value, kind: "onset" };
      }
      continue;
    }
    peaks.push({ timeSeconds, strength: value, kind: "onset" });
  }

  const peakStrength = Math.max(
    maxValue(peaks.map((peak) => peak.strength)),
    1e-9,
  );
  return peaks.map((peak) => ({ ...peak, strength: peak.strength / peakStrength }));
}

function autocorrelationTempo(envelope: number[], hopSeconds: number): { bpm: number; confidence: number } {
  const minBpm = 70;
  const maxBpm = 180;
  const minLag = Math.max(1, Math.round(60 / maxBpm / hopSeconds));
  const maxLag = Math.max(minLag + 1, Math.round(60 / minBpm / hopSeconds));
  let bestLag = minLag;
  let bestScore = -Infinity;
  let secondScore = -Infinity;

  for (let lag = minLag; lag <= maxLag; lag += 1) {
    let score = 0;
    for (let index = lag; index < envelope.length; index += 1) {
      score += (envelope[index] ?? 0) * (envelope[index - lag] ?? 0);
    }
    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestLag = lag;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  const bpm = 60 / (bestLag * hopSeconds);
  const confidence = bestScore <= 0 ? 0 : Math.max(0, Math.min(1, (bestScore - Math.max(0, secondScore)) / bestScore + 0.35));
  return { bpm, confidence };
}

function trackBeats(envelope: number[], times: number[], bpm: number): number[] {
  if (envelope.length === 0 || bpm <= 0) {
    return [];
  }

  const interval = 60 / bpm;
  const hop = times.length > 1 ? (times[1] ?? 0) - (times[0] ?? 0) : 0.01;
  let bestOffset = 0;
  let bestScore = -Infinity;

  for (let offset = 0; offset < interval; offset += hop) {
    let score = 0;
    for (let time = offset; time <= (times.at(-1) ?? 0); time += interval) {
      const index = Math.round(time / hop);
      score += envelope[index] ?? 0;
    }
    if (score > bestScore) {
      bestScore = score;
      bestOffset = offset;
    }
  }

  const beats: number[] = [];
  const duration = times.at(-1) ?? 0;
  for (let time = bestOffset; time <= duration; time += interval) {
    const index = Math.round(time / hop);
    let localBest = index;
    let localValue = envelope[index] ?? 0;
    for (let cursor = Math.max(0, index - 2); cursor <= Math.min(envelope.length - 1, index + 2); cursor += 1) {
      const value = envelope[cursor] ?? 0;
      if (value > localValue) {
        localValue = value;
        localBest = cursor;
      }
    }
    beats.push(times[localBest] ?? time);
  }

  return beats;
}

export function estimateRhythmFromFeatures(features: FrameFeatures): RhythmEstimate {
  const envelope = features.spectralFlux.map((value, index) => value + (features.rms[index] ?? 0) * 0.15);
  const tempo = autocorrelationTempo(envelope, features.hopSeconds);
  const onsets = pickPeaks(features.spectralFlux, features.times, 1.6, 0.05).map((peak) => peak.timeSeconds);
  const beats = trackBeats(envelope, features.times, tempo.bpm);

  return {
    bpm: tempo.bpm,
    bpmConfidence: tempo.confidence,
    beats,
    onsets,
    engine: "dsp-fallback",
  };
}

export function detectTransients(features: FrameFeatures): TransientEvent[] {
  return pickPeaks(features.spectralFlux, features.times, 1.85, 0.04).map((peak) => ({
    ...peak,
    kind: "transient",
  }));
}

function sampleFeature(values: number[], times: number[], timeSeconds: number): number {
  if (values.length === 0 || times.length === 0) {
    return 0;
  }
  let best = 0;
  let bestDistance = Infinity;
  for (let index = 0; index < times.length; index += 1) {
    const distance = Math.abs((times[index] ?? 0) - timeSeconds);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }
  return values[best] ?? 0;
}

export function refineBeatGrid(input: {
  bpm: number;
  beats: number[];
  durationSeconds: number;
  lowFrequencyEnergy: number[];
  times: number[];
}): { originSeconds: number; intervalSeconds: number; beats: number[] } {
  const bpm = input.bpm > 0 ? input.bpm : 120;
  const intervalSeconds = 60 / bpm;
  const hop = 0.005;
  let bestOrigin = input.beats[0] ?? 0;
  let bestScore = -Infinity;

  for (let origin = 0; origin < intervalSeconds; origin += hop) {
    let score = 0;
    let count = 0;
    for (let time = origin; time <= input.durationSeconds; time += intervalSeconds) {
      score += sampleFeature(input.lowFrequencyEnergy, input.times, time);
      count += 1;
    }
    const normalized = count > 0 ? score / count : 0;
    if (normalized > bestScore) {
      bestScore = normalized;
      bestOrigin = origin;
    }
  }

  const beats: number[] = [];
  for (let time = bestOrigin; time <= input.durationSeconds + 1e-6; time += intervalSeconds) {
    if (time >= 0 && time <= input.durationSeconds) {
      beats.push(Number(time.toFixed(4)));
    }
  }

  return {
    originSeconds: bestOrigin,
    intervalSeconds,
    beats: beats.length > 0 ? beats : input.beats,
  };
}
