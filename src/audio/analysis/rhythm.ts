import type { FrameFeatures } from "@/audio/analysis/features";
import type { RhythmEstimate, TransientEvent } from "@/audio/types";
import { maxValue } from "@/core/math";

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
        peaks[peaks.length - 1] = {
          timeSeconds,
          strength: value,
          kind: "onset",
        };
      }
      continue;
    }
    peaks.push({ timeSeconds, strength: value, kind: "onset" });
  }

  const peakStrength = Math.max(
    maxValue(peaks.map((peak) => peak.strength)),
    1e-9,
  );
  return peaks.map((peak) => ({
    ...peak,
    strength: peak.strength / peakStrength,
  }));
}

function sampleAt(
  values: number[],
  times: number[],
  timeSeconds: number,
): number {
  if (values.length === 0 || times.length === 0) {
    return 0;
  }
  const hop =
    times.length > 1 ? Math.max(1e-6, (times[1] ?? 0) - (times[0] ?? 0)) : 0.01;
  const index = Math.round((timeSeconds - (times[0] ?? 0)) / hop);
  if (index < 0 || index >= values.length) {
    return 0;
  }
  return values[index] ?? 0;
}

function autocorrelationTempo(
  envelope: number[],
  hopSeconds: number,
): { bpm: number; confidence: number } {
  const minBpm = 68;
  const maxBpm = 220;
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
    const bpm = 60 / (lag * hopSeconds);
    const danceBias = bpm >= 118 && bpm <= 178 ? 1.08 : 1;
    score *= danceBias;
    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestLag = lag;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  const bpm = 60 / (bestLag * hopSeconds);
  const confidence =
    bestScore <= 0
      ? 0
      : Math.max(
          0,
          Math.min(
            1,
            (bestScore - Math.max(0, secondScore)) / bestScore + 0.35,
          ),
        );
  return { bpm, confidence };
}

function trackBeats(
  envelope: number[],
  times: number[],
  bpm: number,
): number[] {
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
    for (
      let cursor = Math.max(0, index - 2);
      cursor <= Math.min(envelope.length - 1, index + 2);
      cursor += 1
    ) {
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

function kickEnvelope(features: FrameFeatures): number[] {
  return features.lowFlux.map(
    (value, index) =>
      value * 1.15 +
      (features.spectralFlux[index] ?? 0) * 0.7 +
      (features.rms[index] ?? 0) * 0.04,
  );
}

function peakFrameIndex(features: FrameFeatures, timeSeconds: number): number {
  let index = 0;
  let best = Infinity;
  for (let cursor = 0; cursor < features.times.length; cursor += 1) {
    const distance = Math.abs((features.times[cursor] ?? 0) - timeSeconds);
    if (distance < best) {
      best = distance;
      index = cursor;
    }
  }
  return index;
}

export function detectKickTimes(features: FrameFeatures): number[] {
  const lowDrive = features.lowFrequencyEnergy.map(
    (low, index) =>
      low * 1.35 +
      (features.lowFlux[index] ?? 0) * 0.95 +
      (features.rms[index] ?? 0) * 0.12,
  );
  const lowMedian = median(lowDrive);
  const peakSets = [
    pickPeaks(features.lowFlux, features.times, 1.42, 0.132),
    pickPeaks(lowDrive, features.times, 1.28, 0.132),
  ];
  const byTime = new Map<number, TransientEvent>();
  for (const peaks of peakSets) {
    for (const peak of peaks) {
      const key = Math.round(peak.timeSeconds * 100);
      const existing = byTime.get(key);
      if (!existing || peak.strength > existing.strength) {
        byTime.set(key, peak);
      }
    }
  }
  const merged = [...byTime.values()].sort(
    (a, b) => a.timeSeconds - b.timeSeconds,
  );

  return merged
    .filter((peak) => {
      const index = peakFrameIndex(features, peak.timeSeconds);
      const low = features.lowFrequencyEnergy[index] ?? 0;
      const high = features.highFrequencyEnergy[index] ?? 0;
      const drive = lowDrive[index] ?? 0;
      return (
        peak.strength >= 0.18 &&
        low >= high * 0.48 &&
        drive >= lowMedian * 0.55
      );
    })
    .map((peak) => peak.timeSeconds);
}

function tempoFromKickIntervals(kickTimes: number[]): number | null {
  if (kickTimes.length < 6) {
    return null;
  }
  const intervals: number[] = [];
  for (let index = 1; index < kickTimes.length; index += 1) {
    const gap = (kickTimes[index] ?? 0) - (kickTimes[index - 1] ?? 0);
    if (gap >= 0.28 && gap <= 0.9) {
      intervals.push(gap);
    }
  }
  if (intervals.length < 4) {
    return null;
  }
  const bpm = 60 / median(intervals);
  return bpm >= 68 && bpm <= 220 ? bpm : null;
}

function gridScore(
  bpm: number,
  originSeconds: number,
  durationSeconds: number,
  onsetEnvelope: number[],
  times: number[],
): number {
  if (bpm <= 0) {
    return 0;
  }
  const interval = 60 / bpm;
  let score = 0;
  let count = 0;
  for (let time = originSeconds; time <= durationSeconds; time += interval) {
    score += sampleAt(onsetEnvelope, times, time);
    count += 1;
  }
  return count > 0 ? score / count : 0;
}

function phaseOriginFromOnsets(
  peaks: TransientEvent[],
  bpm: number,
  durationSeconds: number,
): number | null {
  if (peaks.length < 8 || bpm <= 0) {
    return null;
  }
  const interval = 60 / bpm;
  const windowSeconds = Math.min(72, durationSeconds);
  const windowPeaks = peaks
    .filter((peak) => peak.timeSeconds <= windowSeconds)
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 96);
  if (windowPeaks.length < 8) {
    return null;
  }
  let bestOrigin = 0;
  let bestScore = -Infinity;
  for (let origin = 0; origin < interval; origin += 0.002) {
    let score = 0;
    for (const peak of windowPeaks) {
      const phase =
        (((peak.timeSeconds - origin) % interval) + interval) % interval;
      const distance = Math.min(phase, interval - phase);
      if (distance < 0.042) {
        score += peak.strength;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestOrigin = origin;
    }
  }
  const density = bestScore / windowPeaks.length;
  return density >= 0.1 ? bestOrigin : null;
}

function bestOrigin(
  bpm: number,
  durationSeconds: number,
  onsetEnvelope: number[],
  times: number[],
  options?: { earlyBias?: boolean },
): { originSeconds: number; score: number } {
  const interval = 60 / Math.max(bpm, 1);
  const earlyBias = options?.earlyBias ?? false;
  const coarse: Array<{ originSeconds: number; score: number }> = [];
  for (let origin = 0; origin < interval; origin += 0.01) {
    const score = gridScore(
      bpm,
      origin,
      durationSeconds,
      onsetEnvelope,
      times,
    );
    coarse.push({ originSeconds: origin, score });
  }
  coarse.sort((a, b) => b.score - a.score);
  const peakScore = coarse[0]?.score ?? 0;
  const nearPeak = coarse.filter(
    (entry) => entry.score >= peakScore * (earlyBias ? 0.97 : 1),
  );
  const introWindow = Math.min(52, durationSeconds);
  let best = nearPeak[0]?.originSeconds ?? 0;
  let bestScore = nearPeak[0]?.score ?? 0;
  if (earlyBias && introWindow > 4 && nearPeak.length > 1) {
    let bestIntro = -Infinity;
    for (const entry of nearPeak.slice(0, 8)) {
      const introScore = gridScore(
        bpm,
        entry.originSeconds,
        introWindow,
        onsetEnvelope,
        times,
      );
      if (introScore > bestIntro) {
        bestIntro = introScore;
        best = entry.originSeconds;
        bestScore = entry.score;
      }
    }
  }
  const window = Math.min(0.06, interval * 0.18);
  for (
    let origin = Math.max(0, best - window);
    origin <= Math.min(interval - 1e-6, best + window);
    origin += 0.00025
  ) {
    const score = gridScore(
      bpm,
      origin,
      durationSeconds,
      onsetEnvelope,
      times,
    );
    if (score > bestScore) {
      bestScore = score;
      best = origin;
    }
  }
  return { originSeconds: best, score: bestScore };
}

function octaveCandidates(bpm: number): number[] {
  const values = [bpm, bpm * 2, bpm / 2, bpm * 1.5, bpm / 1.5];
  return [
    ...new Set(
      values
        .filter((value) => value >= 68 && value <= 220)
        .map((value) => Number(value.toFixed(3))),
    ),
  ];
}

export function resolveTempo(input: {
  features: FrameFeatures;
  durationSeconds: number;
  rhythm: RhythmEstimate;
}): RhythmEstimate {
  const envelope = kickEnvelope(input.features);
  const kicks = detectKickTimes(input.features);
  const kickBpm = tempoFromKickIntervals(kicks);
  const seeds = [
    ...octaveCandidates(input.rhythm.bpm),
    ...(kickBpm ? octaveCandidates(kickBpm) : []),
  ];
  const candidates = neighborhoodCandidates(seeds);

  let bestBpm = input.rhythm.bpm > 0 ? input.rhythm.bpm : 120;
  let bestScore = -Infinity;
  const preferred = kickBpm ?? input.rhythm.bpm;
  for (const bpm of candidates) {
    const score = tempoScore({
      bpm,
      durationSeconds: input.durationSeconds,
      envelope,
      times: input.features.times,
      kicks,
      preferred,
      rhythm: input.rhythm,
    });
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }

  const refinedBpm = refineTempoBpm({
    bpm: bestBpm,
    durationSeconds: input.durationSeconds,
    onsetEnvelope: envelope,
    times: input.features.times,
  });

  return {
    ...input.rhythm,
    bpm: refinedBpm,
    bpmConfidence: Math.max(input.rhythm.bpmConfidence, 0.4),
  };
}

function neighborhoodCandidates(seeds: number[]): number[] {
  const values = new Set<number>();
  for (const seed of seeds) {
    for (let bpm = seed - 10; bpm <= seed + 10; bpm += 0.5) {
      if (bpm >= 68 && bpm <= 220) {
        values.add(Number(bpm.toFixed(3)));
      }
    }
  }
  return [...values];
}

function tempoScore(input: {
  bpm: number;
  durationSeconds: number;
  envelope: number[];
  times: number[];
  kicks: number[];
  preferred: number;
  rhythm: RhythmEstimate;
}): number {
  const origin = bestOrigin(
    input.bpm,
    input.durationSeconds,
    input.envelope,
    input.times,
  );
  const kickAgreement =
    input.kicks.length === 0
      ? 0
      : input.kicks.filter((time) => {
          const interval = 60 / input.bpm;
          const phase =
            (((time - origin.originSeconds) % interval) + interval) % interval;
          return Math.min(phase, interval - phase) < 0.05;
        }).length / input.kicks.length;
  const closeness =
    input.preferred > 0
      ? 1 -
        Math.min(0.45, Math.abs(input.bpm - input.preferred) / input.preferred)
      : 1;
  const danceBias =
    input.bpm >= 118 && input.bpm <= 178
      ? 1.1
      : input.bpm >= 158 && input.bpm <= 175
        ? 1.14
        : input.bpm >= 90
          ? 1.02
          : 0.9;
  const essentiaBias =
    input.rhythm.engine === "essentia.js" &&
    Math.abs(input.bpm - input.rhythm.bpm) < 1.5
      ? 1.08
      : 1;
  return (
    origin.score * (0.5 + kickAgreement) * closeness * danceBias * essentiaBias
  );
}

function refineTempoBpm(input: {
  bpm: number;
  durationSeconds: number;
  onsetEnvelope: number[];
  times: number[];
}): number {
  const start = Math.max(68, input.bpm * 0.96);
  const end = Math.min(220, input.bpm * 1.04);
  let bestBpm = input.bpm;
  let bestScore = -Infinity;
  for (let bpm = start; bpm <= end + 1e-6; bpm += 0.025) {
    const origin = bestOrigin(
      bpm,
      input.durationSeconds,
      input.onsetEnvelope,
      input.times,
    );
    if (origin.score > bestScore) {
      bestScore = origin.score;
      bestBpm = bpm;
    }
  }
  return Number(bestBpm.toFixed(3));
}

export function estimateRhythmFromFeatures(
  features: FrameFeatures,
): RhythmEstimate {
  const envelope = kickEnvelope(features);
  const tempo = autocorrelationTempo(envelope, features.hopSeconds);
  const onsets = pickPeaks(
    features.spectralFlux,
    features.times,
    1.6,
    0.05,
  ).map((peak) => peak.timeSeconds);
  const beats = trackBeats(envelope, features.times, tempo.bpm);
  const kicks = detectKickTimes(features);
  const kickBpm = tempoFromKickIntervals(kicks);

  return {
    bpm: kickBpm ?? tempo.bpm,
    bpmConfidence: tempo.confidence,
    beats,
    onsets,
    engine: "dsp-fallback",
  };
}

export function detectTransients(features: FrameFeatures): TransientEvent[] {
  return pickPeaks(features.spectralFlux, features.times, 1.85, 0.04).map(
    (peak) => ({
      ...peak,
      kind: "transient",
    }),
  );
}

export function kickPhaseOrigin(
  kickTimes: number[],
  beatPeriodSeconds: number,
): number | null {
  if (kickTimes.length < 4 || beatPeriodSeconds <= 0) {
    return null;
  }
  const hop = Math.min(0.004, beatPeriodSeconds / 80);
  let bestOrigin = 0;
  let bestHits = 0;
  const tolerance = Math.min(0.038, beatPeriodSeconds * 0.09);
  for (let origin = 0; origin < beatPeriodSeconds; origin += hop) {
    let hits = 0;
    for (const time of kickTimes) {
      const phase =
        (((time - origin) % beatPeriodSeconds) + beatPeriodSeconds) %
        beatPeriodSeconds;
      if (Math.min(phase, beatPeriodSeconds - phase) < tolerance) {
        hits += 1;
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestOrigin = origin;
    }
  }
  return bestHits / kickTimes.length >= 0.52 ? bestOrigin : null;
}

function snapBeatToEnvelope(
  timeSeconds: number,
  onsetEnvelope: number[],
  times: number[],
  windowSeconds = 0.045,
): number {
  let bestTime = timeSeconds;
  let bestValue = -Infinity;
  for (let index = 0; index < times.length; index += 1) {
    const time = times[index] ?? 0;
    if (Math.abs(time - timeSeconds) > windowSeconds) {
      continue;
    }
    const value = onsetEnvelope[index] ?? 0;
    if (value > bestValue) {
      bestValue = value;
      bestTime = time;
    }
  }
  return bestTime;
}

export function refineBeatGrid(input: {
  bpm: number;
  beats: number[];
  durationSeconds: number;
  onsetEnvelope: number[];
  times: number[];
  kickTimes?: number[];
  phaseEnvelope?: number[];
}): { originSeconds: number; intervalSeconds: number; beats: number[] } {
  const bpm = input.bpm > 0 ? input.bpm : 120;
  const intervalSeconds = 60 / bpm;
  const phaseEnvelope = input.phaseEnvelope ?? input.onsetEnvelope;
  const onsetPeaks = pickPeaks(
    phaseEnvelope,
    input.times,
    1.32,
    intervalSeconds * 0.38,
  );
  const onsetPhase = phaseOriginFromOnsets(
    onsetPeaks,
    bpm,
    input.durationSeconds,
  );
  const envelopeOrigin = bestOrigin(
    bpm,
    input.durationSeconds,
    phaseEnvelope,
    input.times,
    { earlyBias: true },
  );
  const kickPhase = kickPhaseOrigin(input.kickTimes ?? [], intervalSeconds);
  const kickPhaseScore =
    kickPhase !== null
      ? gridScore(
          bpm,
          kickPhase,
          input.durationSeconds,
          phaseEnvelope,
          input.times,
        )
      : 0;
  const earlyKickCount = (input.kickTimes ?? []).filter(
    (time) => time < Math.min(48, input.durationSeconds),
  ).length;
  let originSeconds =
    onsetPhase !== null
      ? onsetPhase
      : envelopeOrigin.originSeconds;
  if (
    kickPhase !== null &&
    earlyKickCount >= 14 &&
    kickPhaseScore >= envelopeOrigin.score * 0.88
  ) {
    originSeconds = kickPhase;
  }

  const beats: number[] = [];
  for (
    let time = originSeconds;
    time <= input.durationSeconds + 1e-6;
    time += intervalSeconds
  ) {
    if (time >= 0 && time <= input.durationSeconds) {
      const snapped = snapBeatToEnvelope(
        time,
        phaseEnvelope,
        input.times,
        0.032,
      );
      const snappedSample = sampleAt(phaseEnvelope, input.times, snapped);
      const gridSample = sampleAt(phaseEnvelope, input.times, time);
      const beatTime =
        snappedSample > gridSample * 1.08 && Math.abs(snapped - time) < 0.028
          ? snapped
          : time;
      beats.push(Number(beatTime.toFixed(4)));
    }
  }

  return {
    originSeconds,
    intervalSeconds,
    beats: beats.length > 0 ? beats : input.beats,
  };
}

export function kickAlignedEnvelope(features: FrameFeatures): number[] {
  return kickEnvelope(features);
}
