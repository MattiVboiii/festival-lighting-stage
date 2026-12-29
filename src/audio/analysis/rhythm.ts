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

function lagCorrelationScore(
  envelope: number[],
  lag: number,
): number {
  const lagInt = Math.max(1, Math.round(lag));
  let score = 0;
  for (let index = lagInt; index < envelope.length; index += 1) {
    score += (envelope[index] ?? 0) * (envelope[index - lagInt] ?? 0);
  }
  return score;
}

function parabolicPeakLag(
  envelope: number[],
  centerLag: number,
): number {
  const y0 = lagCorrelationScore(envelope, centerLag - 1);
  const y1 = lagCorrelationScore(envelope, centerLag);
  const y2 = lagCorrelationScore(envelope, centerLag + 1);
  const denom = y0 - 2 * y1 + y2;
  if (Math.abs(denom) < 1e-9) {
    return centerLag;
  }
  const delta = (0.5 * (y0 - y2)) / denom;
  return Math.max(1, centerLag + Math.max(-0.5, Math.min(0.5, delta)));
}

function autocorrelationTempo(
  envelope: number[],
  hopSeconds: number,
): { bpm: number; confidence: number } {
  const minBpm = 65;
  const maxBpm = 220;
  const minLag = Math.max(1, Math.round(60 / maxBpm / hopSeconds));
  const maxLag = Math.max(minLag + 1, Math.round(60 / minBpm / hopSeconds));
  let bestLag = minLag;
  let bestScore = -Infinity;
  let secondScore = -Infinity;

  for (let lag = minLag; lag <= maxLag; lag += 1) {
    let score = lagCorrelationScore(envelope, lag);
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

  const refinedLag = parabolicPeakLag(envelope, bestLag);
  const bpm = 60 / (refinedLag * hopSeconds);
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

function mergeCloseEvents(times: number[], minGapSeconds: number): number[] {
  const merged: number[] = [];
  for (const time of times) {
    const last = merged.at(-1);
    if (last === undefined || time - last >= minGapSeconds) {
      merged.push(time);
    }
  }
  return merged;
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

  const kickTimes = merged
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
  return mergeCloseEvents(kickTimes, 0.26);
}

function pushIoI(intervals: number[], gap: number, minGap: number, maxGap: number) {
  if (gap < minGap || gap > maxGap) {
    return;
  }
  intervals.push(gap);
  const half = gap / 2;
  if (half >= minGap * 0.92 && half <= maxGap * 0.55) {
    intervals.push(half);
  }
  const two = gap * 2;
  if (two >= minGap && two <= maxGap * 1.06) {
    intervals.push(two);
  }
}

export function tempoFromInterOnsetIntervals(
  peakTimes: number[],
  minBpm = 68,
  maxBpm = 220,
): number | null {
  if (peakTimes.length < 8) {
    return null;
  }
  const minGap = 60 / maxBpm;
  const maxGap = 60 / minBpm;
  const intervals: number[] = [];
  for (let index = 1; index < peakTimes.length; index += 1) {
    pushIoI(
      intervals,
      (peakTimes[index] ?? 0) - (peakTimes[index - 1] ?? 0),
      minGap * 0.9,
      maxGap * 1.08,
    );
  }
  if (intervals.length < 6) {
    return null;
  }
  const medianGap = median(intervals);
  const tight = intervals.filter(
    (gap) => gap >= medianGap * 0.84 && gap <= medianGap * 1.18,
  );
  const source = tight.length >= 6 ? tight : intervals;
  const binWidth = 0.00035;
  const histogram = new Map<number, number>();
  for (const gap of source) {
    const bin = Math.round(gap / binWidth) * binWidth;
    histogram.set(bin, (histogram.get(bin) ?? 0) + 1);
  }
  let bestBin = 0;
  let bestWeight = -Infinity;
  for (const [bin, weight] of histogram) {
    const bpm = 60 / bin;
    const danceBias = bpm >= 115 && bpm <= 175 ? 1.12 : 1;
    const weighted = weight * danceBias;
    if (weighted > bestWeight) {
      bestWeight = weighted;
      bestBin = bin;
    }
  }
  if (bestBin <= 0) {
    return null;
  }
  const neighbors = [bestBin - binWidth, bestBin, bestBin + binWidth]
    .map((bin) => ({
      bin,
      weight: histogram.get(bin) ?? 0,
    }))
    .filter((entry) => entry.weight > 0);
  let refinedGap = bestBin;
  if (neighbors.length === 3) {
    const y0 = neighbors[0]?.weight ?? 0;
    const y1 = neighbors[1]?.weight ?? 0;
    const y2 = neighbors[2]?.weight ?? 0;
    const denom = y0 - 2 * y1 + y2;
    if (Math.abs(denom) > 1e-9) {
      const delta = (0.5 * (y0 - y2)) / denom;
      refinedGap = bestBin + delta * binWidth;
    }
  }
  const bpm = 60 / refinedGap;
  return bpm >= minBpm && bpm <= maxBpm ? bpm : null;
}

function tempoFromKickIntervals(kickTimes: number[]): number | null {
  return tempoFromInterOnsetIntervals(kickTimes, 65, 220);
}

function tempoFromLongBaselinePairs(
  kickTimes: number[],
  seedBpm: number,
): number | null {
  if (kickTimes.length < 40) {
    return null;
  }
  const seedPeriod = 60 / seedBpm;
  const periods: number[] = [];
  for (let start = 0; start < kickTimes.length - 16; start += 3) {
    for (
      let end = start + 16;
      end < Math.min(kickTimes.length, start + 140);
      end += 4
    ) {
      const delta = (kickTimes[end] ?? 0) - (kickTimes[start] ?? 0);
      const beats = Math.max(1, Math.round(delta / seedPeriod));
      if (beats < 16) {
        continue;
      }
      const period = delta / beats;
      if (period >= 0.33 && period <= 0.52) {
        periods.push(period);
      }
    }
  }
  if (periods.length < 8) {
    return null;
  }
  periods.sort((a, b) => a - b);
  const median = periods[Math.floor(periods.length / 2)] ?? 0;
  const bpm = 60 / median;
  return bpm >= 68 && bpm <= 220 ? bpm : null;
}

function combGridTempo(input: {
  envelope: number[];
  times: number[];
  durationSeconds: number;
  minBpm: number;
  maxBpm: number;
}): number | null {
  let bestBpm = 0;
  let bestScore = -Infinity;
  for (let bpm = input.minBpm; bpm <= input.maxBpm; bpm += 0.05) {
    const origin = bestOrigin(
      bpm,
      input.durationSeconds,
      input.envelope,
      input.times,
    );
    const tailStart = Math.max(0, input.durationSeconds - 52);
    const tail = gridScore(
      bpm,
      origin.originSeconds,
      input.durationSeconds,
      input.envelope,
      input.times,
      tailStart,
    );
    const score = origin.score * 0.55 + tail * 0.45;
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }
  if (bestBpm <= 0) {
    return null;
  }
  for (
    let bpm = bestBpm - 0.2;
    bpm <= bestBpm + 0.2 + 1e-6;
    bpm += 0.005
  ) {
    const origin = bestOrigin(
      bpm,
      input.durationSeconds,
      input.envelope,
      input.times,
    );
    const tailStart = Math.max(0, input.durationSeconds - 52);
    const tail = gridScore(
      bpm,
      origin.originSeconds,
      input.durationSeconds,
      input.envelope,
      input.times,
      tailStart,
    );
    const score = origin.score * 0.55 + tail * 0.45;
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }
  return bestBpm;
}

function tempoFromKickCoherence(
  kickTimes: number[],
  durationSeconds: number,
  minBpm: number,
  maxBpm: number,
): number | null {
  const kicks = kickTimes.filter(
    (time) => time > 28 && time < durationSeconds - 6,
  );
  if (kicks.length < 40) {
    return null;
  }
  let bestBpm = 0;
  let bestError = Infinity;
  for (let bpm = minBpm; bpm <= maxBpm; bpm += 0.05) {
    const interval = 60 / bpm;
    const origin = kickPhaseOrigin(kicks, interval);
    if (origin === null) {
      continue;
    }
    const errors: number[] = [];
    for (const time of kicks) {
      const beatIndex = Math.round((time - origin) / interval);
      const expected = origin + beatIndex * interval;
      errors.push(Math.abs(time - expected));
    }
    errors.sort((a, b) => a - b);
    const medianError = errors[Math.floor(errors.length / 2)] ?? Infinity;
    const tail = kicks.filter((time) => time > durationSeconds * 0.72);
    const tailErrors = tail.map((time) => {
      const beatIndex = Math.round((time - origin) / interval);
      const expected = origin + beatIndex * interval;
      return Math.abs(time - expected);
    });
    const tailMedian =
      tailErrors.length > 0
        ? tailErrors.sort((a, b) => a - b)[
            Math.floor(tailErrors.length / 2)
          ] ?? medianError
        : medianError;
    const penalty = medianError * 0.55 + tailMedian * 0.45;
    if (penalty < bestError) {
      bestError = penalty;
      bestBpm = bpm;
    }
  }
  if (bestError >= 0.028) {
    return null;
  }
  for (
    let bpm = bestBpm - 0.12;
    bpm <= bestBpm + 0.12 + 1e-6;
    bpm += 0.002
  ) {
    const interval = 60 / bpm;
    const origin = kickPhaseOrigin(kicks, interval);
    if (origin === null) {
      continue;
    }
    const errors = kicks.map((time) => {
      const beatIndex = Math.round((time - origin) / interval);
      return Math.abs(time - (origin + beatIndex * interval));
    });
    errors.sort((a, b) => a - b);
    const medianError = errors[Math.floor(errors.length / 2)] ?? Infinity;
  if (medianError < bestError) {
      bestError = medianError;
      bestBpm = bpm;
    }
  }
  return bestError < 0.028 ? bestBpm : null;
}

function tempoFromOnsetAlignment(
  peaks: TransientEvent[],
  durationSeconds: number,
  minBpm: number,
  maxBpm: number,
): number | null {
  const ranked = peaks
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 220);
  if (ranked.length < 24) {
    return null;
  }
  let bestBpm = 0;
  let bestScore = -Infinity;
  const center = minBpm + (maxBpm - minBpm) / 2;
  const scan = (from: number, to: number, step: number) => {
    for (let bpm = from; bpm <= to + 1e-6; bpm += step) {
      const interval = 60 / bpm;
      const origin = phaseOriginFromOnsets(
        ranked,
        bpm,
        durationSeconds,
        Math.min(90, durationSeconds),
      );
      if (origin === null) {
        continue;
      }
      let score = 0;
      for (const peak of ranked) {
        const phase =
          (((peak.timeSeconds - origin) % interval) + interval) % interval;
        const distance = Math.min(phase, interval - phase);
        if (distance < 0.038) {
          score += peak.strength;
        }
      }
      const danceBias = bpm >= 155 && bpm <= 168 ? 1.04 : 1;
      score *= danceBias;
      if (score > bestScore) {
        bestScore = score;
        bestBpm = bpm;
      }
    }
  };
  scan(minBpm, maxBpm, 0.25);
  if (bestBpm > 0) {
    scan(bestBpm - 0.75, bestBpm + 0.75, 0.02);
  } else {
    scan(center - 25, center + 25, 0.25);
  }
  return bestScore > ranked.length * 0.08 ? bestBpm : null;
}

function gridScore(
  bpm: number,
  originSeconds: number,
  durationSeconds: number,
  onsetEnvelope: number[],
  times: number[],
  rangeStartSeconds = 0,
): number {
  if (bpm <= 0) {
    return 0;
  }
  const interval = 60 / bpm;
  let score = 0;
  let count = 0;
  for (let time = originSeconds; time <= durationSeconds; time += interval) {
    if (time < rangeStartSeconds) {
      continue;
    }
    score += sampleAt(onsetEnvelope, times, time);
    count += 1;
  }
  return count > 0 ? score / count : 0;
}

function phaseOriginFromOnsets(
  peaks: TransientEvent[],
  bpm: number,
  durationSeconds: number,
  alignWindowSeconds?: number,
): number | null {
  if (peaks.length < 8 || bpm <= 0) {
    return null;
  }
  const interval = 60 / bpm;
  const windowSeconds = Math.min(
    alignWindowSeconds ?? 72,
    durationSeconds,
  );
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

  const onsetPeakEvents = pickPeaks(
    input.features.lowFlux,
    input.features.times,
    1.28,
    0.11,
  );
  const onsetPeaks = onsetPeakEvents.map((peak) => peak.timeSeconds);
  const ioiBpm = tempoFromInterOnsetIntervals(onsetPeaks, 115, 175);
  const alignBpm = tempoFromOnsetAlignment(
    onsetPeakEvents,
    input.durationSeconds,
    115,
    175,
  );
  const kickCoherenceBpm = tempoFromKickCoherence(
    kicks,
    input.durationSeconds,
    115,
    175,
  );
  const combEnv = input.features.lowFrequencyEnergy.map(
    (value, index) =>
      value * (input.features.lowFlux[index] ?? 0) +
      (input.features.lowFlux[index] ?? 0) * 12,
  );
  const combBpm = combGridTempo({
    envelope: combEnv,
    times: input.features.times,
    durationSeconds: input.durationSeconds,
    minBpm: 115,
    maxBpm: 175,
  });
  const coarseSeed =
    combBpm ?? kickCoherenceBpm ?? alignBpm ?? ioiBpm ?? bestBpm;
  const baselineBpm = tempoFromLongBaselinePairs(kicks, coarseSeed);
  const seedBpm = baselineBpm ?? coarseSeed;
  const refinedBpm = refineTempoBpm({
    bpm: seedBpm,
    durationSeconds: input.durationSeconds,
    onsetEnvelope: envelope,
    phaseEnvelope: input.features.lowFlux,
    times: input.features.times,
    onsetPeaks,
    kickTimes: kicks,
  });

  const disambiguated = disambiguateTempoOctave({
    bpm: refinedBpm,
    features: input.features,
    kickTimes: kicks,
    durationSeconds: input.durationSeconds,
  });

  return {
    ...input.rhythm,
    bpm: disambiguated,
    bpmConfidence: Math.max(input.rhythm.bpmConfidence, 0.4),
  };
}

function snareProxyTimes(features: FrameFeatures): number[] {
  return pickPeaks(features.midFlux, features.times, 1.38, 0.13).map(
    (peak) => peak.timeSeconds,
  );
}

function backbeatAlignmentScore(
  bpm: number,
  originSeconds: number,
  snareTimes: number[],
): number {
  if (snareTimes.length < 10 || bpm <= 0) {
    return 0;
  }
  const interval = 60 / bpm;
  let hits = 0;
  for (const time of snareTimes) {
    const beatIndex = Math.round((time - originSeconds) / interval);
    const phase = beatIndex % 4;
    const expected = originSeconds + beatIndex * interval;
    if (
      (phase === 1 || phase === 3 || phase === -1) &&
      Math.abs(time - expected) < interval * 0.14
    ) {
      hits += 1;
    }
  }
  return hits / snareTimes.length;
}

function kickEveryBeatScore(
  bpm: number,
  originSeconds: number,
  kickTimes: number[],
): number {
  if (kickTimes.length < 12 || bpm <= 0) {
    return 0;
  }
  const interval = 60 / bpm;
  let hits = 0;
  for (const time of kickTimes) {
    const beatIndex = Math.round((time - originSeconds) / interval);
    const expected = originSeconds + beatIndex * interval;
    if (Math.abs(time - expected) < interval * 0.12) {
      hits += 1;
    }
  }
  return hits / kickTimes.length;
}

/** Prefer half-time for hip-hop backbeats, double-time for dense four-on-the-floor kicks. */
export function disambiguateTempoOctave(input: {
  bpm: number;
  features: FrameFeatures;
  kickTimes: number[];
  durationSeconds: number;
}): number {
  const kickIntervalBpm = tempoFromKickIntervals(input.kickTimes);
  const seeds = [
    input.bpm,
    input.bpm / 2,
    input.bpm * 2,
    (input.bpm * 2) / 3,
    (input.bpm * 3) / 4,
    (input.bpm * 3) / 2,
    ...(kickIntervalBpm ? [kickIntervalBpm, kickIntervalBpm * 2] : []),
  ]
    .filter((value) => value >= 65 && value <= 220)
    .map((value) => Number(value.toFixed(3)));

  const snares = snareProxyTimes(input.features);
  const envelope = kickEnvelope(input.features);

  let best = input.bpm;
  let bestScore = -Infinity;
  for (const bpm of [...new Set(seeds)]) {
    const originSeconds = bestOrigin(
      bpm,
      input.durationSeconds,
      envelope,
      input.features.times,
    ).originSeconds;
    const backbeat = backbeatAlignmentScore(bpm, originSeconds, snares);
    const kickGrid = kickEveryBeatScore(bpm, originSeconds, input.kickTimes);
    const coherence = tempoFromKickCoherence(
      input.kickTimes,
      input.durationSeconds,
      Math.max(65, bpm - 6),
      Math.min(220, bpm + 6),
    );
    const coherenceFavor =
      coherence && Math.abs(coherence - bpm) < 1.2 ? 1.22 : 1;
    const kickIntervalFavor =
      kickIntervalBpm && Math.abs(kickIntervalBpm - bpm) < 1.5 ? 1.25 : 1;
    const halfTimeFavor = bpm <= 110 && backbeat > 0.32 ? 1.28 : 1;
    const danceFavor =
      bpm >= 138 && bpm <= 160 && kickGrid > 0.5 ? 1.18 : 1;
    const highPenalty = bpm > 172 ? 0.62 : bpm > 155 ? 0.82 : 1;
    const score =
      (backbeat * 1.35 * halfTimeFavor +
        kickGrid * 1.15 * danceFavor) *
        coherenceFavor *
        kickIntervalFavor *
        highPenalty -
      Math.abs(bpm - input.bpm) / Math.max(40, input.bpm) * 0.12;
    if (score > bestScore) {
      bestScore = score;
      best = bpm;
    }
  }

  const trapCandidate = best * (2 / 3);
  if (trapCandidate >= 65 && trapCandidate <= 108 && best > trapCandidate + 8) {
    const trapOrigin = bestOrigin(
      trapCandidate,
      input.durationSeconds,
      envelope,
      input.features.times,
    ).originSeconds;
    const trapBack = backbeatAlignmentScore(
      trapCandidate,
      trapOrigin,
      snares,
    );
    const bestOriginSeconds = bestOrigin(
      best,
      input.durationSeconds,
      envelope,
      input.features.times,
    ).originSeconds;
    const bestBack = backbeatAlignmentScore(best, bestOriginSeconds, snares);
    if (trapBack > bestBack + 0.06) {
      best = trapCandidate;
    }
  }

  const halfCandidate = best / 2;
  if (halfCandidate >= 65 && halfCandidate <= 88 && best >= 130) {
    const halfOrigin = bestOrigin(
      halfCandidate,
      input.durationSeconds,
      envelope,
      input.features.times,
    ).originSeconds;
    const halfBack = backbeatAlignmentScore(
      halfCandidate,
      halfOrigin,
      snares,
    );
    const bestOriginSeconds = bestOrigin(
      best,
      input.durationSeconds,
      envelope,
      input.features.times,
    ).originSeconds;
    const bestBack = backbeatAlignmentScore(best, bestOriginSeconds, snares);
    if (halfBack > bestBack + 0.05) {
      best = halfCandidate;
    }
  }

  if (kickIntervalBpm && Math.abs(kickIntervalBpm - best) > 1.5) {
    const originSeconds = bestOrigin(
      kickIntervalBpm,
      input.durationSeconds,
      envelope,
      input.features.times,
    ).originSeconds;
    const kickScore =
      kickEveryBeatScore(kickIntervalBpm, originSeconds, input.kickTimes) *
        1.2 +
      backbeatAlignmentScore(kickIntervalBpm, originSeconds, snares);
    const bestOriginSeconds = bestOrigin(
      best,
      input.durationSeconds,
      envelope,
      input.features.times,
    ).originSeconds;
    const currentScore =
      kickEveryBeatScore(best, bestOriginSeconds, input.kickTimes) +
      backbeatAlignmentScore(best, bestOriginSeconds, snares);
    if (kickScore > currentScore * 1.04) {
      best = kickIntervalBpm;
    }
  }

  if (
    kickIntervalBpm &&
    kickIntervalBpm < 108 &&
    best > kickIntervalBpm * 1.22
  ) {
    best = kickIntervalBpm;
  }

  return Number(best.toFixed(3));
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
  const beatNetBias =
    input.rhythm.engine === "beatnet-onnx" &&
    Math.abs(input.bpm - input.rhythm.bpm) < 1.5
      ? 1.08
      : 1;
  return (
    origin.score * (0.5 + kickAgreement) * closeness * danceBias * beatNetBias
  );
}

/** Light tempo octave check when BeatNet already supplied beat/downbeat times. */
export function finalizeBeatNetRhythm(input: {
  rhythm: RhythmEstimate;
  features: FrameFeatures;
  durationSeconds: number;
}): RhythmEstimate {
  const kicks = detectKickTimes(input.features);
  const seed =
    bpmFromBeatTimesForRhythm(input.rhythm.beats) || input.rhythm.bpm;
  const bpm =
    seed > 0
      ? disambiguateTempoOctave({
          bpm: seed,
          features: input.features,
          kickTimes:
            kicks.length >= 12 ? kicks : input.rhythm.beats.slice(0, 220),
          durationSeconds: input.durationSeconds,
        })
      : input.rhythm.bpm;
  return {
    ...input.rhythm,
    bpm,
    bpmConfidence: Math.max(input.rhythm.bpmConfidence, 0.48),
  };
}

function bpmFromBeatTimesForRhythm(beats: number[]): number {
  const fromIoI = tempoFromInterOnsetIntervals(beats, 65, 220);
  if (fromIoI) {
    return fromIoI;
  }
  if (beats.length < 2) {
    return 0;
  }
  const intervals: number[] = [];
  for (let index = 1; index < beats.length; index += 1) {
    intervals.push((beats[index] ?? 0) - (beats[index - 1] ?? 0));
  }
  intervals.sort((a, b) => a - b);
  const median = intervals[Math.floor(intervals.length / 2)] ?? 0;
  return median > 0 ? 60 / median : 0;
}

function tempoRefinementScore(input: {
  bpm: number;
  durationSeconds: number;
  onsetEnvelope: number[];
  phaseEnvelope: number[];
  times: number[];
  onsetPeaks: number[];
  kickTimes?: number[];
}): number {
  const origin = bestOrigin(
    input.bpm,
    input.durationSeconds,
    input.phaseEnvelope,
    input.times,
  );
  const tailStart = Math.max(0, input.durationSeconds - 48);
  const tailScore = gridScore(
    input.bpm,
    origin.originSeconds,
    input.durationSeconds,
    input.phaseEnvelope,
    input.times,
    tailStart,
  );
  const headScore = gridScore(
    input.bpm,
    origin.originSeconds,
    Math.min(56, input.durationSeconds),
    input.phaseEnvelope,
    input.times,
  );
  const ioiBpm = tempoFromInterOnsetIntervals(
    input.onsetPeaks,
    115,
    175,
  );
  const coherencePenalty = (() => {
    const kickTimes = input.kickTimes ?? [];
    if (kickTimes.length < 40) {
      return 1;
    }
    const interval = 60 / input.bpm;
    const phaseOrigin =
      kickPhaseOrigin(kickTimes, interval) ?? origin.originSeconds;
    const tail = kickTimes.filter(
      (time) => time > input.durationSeconds * 0.7,
    );
    const sample = tail.length > 12 ? tail : kickTimes;
    const errors = sample.map((time) => {
      const beatIndex = Math.round((time - phaseOrigin) / interval);
      return Math.abs(time - (phaseOrigin + beatIndex * interval));
    });
    errors.sort((a, b) => a - b);
    const median = errors[Math.floor(errors.length / 2)] ?? 0.05;
    return Math.max(0.35, 1 - median * 18);
  })();
  const ioiCloseness =
    ioiBpm && ioiBpm > 0
      ? 1 - Math.min(0.25, Math.abs(input.bpm - ioiBpm) / ioiBpm)
      : 1;
  return (
    (headScore * 1.1 + tailScore * 1.2) *
    ioiCloseness *
    coherencePenalty *
    (0.85 + origin.score * 0.0015)
  );
}

function refineTempoBpm(input: {
  bpm: number;
  durationSeconds: number;
  onsetEnvelope: number[];
  phaseEnvelope?: number[];
  times: number[];
  onsetPeaks?: number[];
  kickTimes?: number[];
}): number {
  const phaseEnvelope = input.phaseEnvelope ?? input.onsetEnvelope;
  const onsetPeaks = input.onsetPeaks ?? [];
  const kickTimes = input.kickTimes ?? [];
  const slow = input.bpm < 112;
  const start = Math.max(slow ? 65 : 115, input.bpm - 2.2);
  const end = Math.min(slow ? 118 : 175, input.bpm + 2.2);
  let bestBpm = input.bpm;
  let bestScore = -Infinity;
  for (let bpm = start; bpm <= end + 1e-6; bpm += 0.04) {
    const score = tempoRefinementScore({
      bpm,
      durationSeconds: input.durationSeconds,
      onsetEnvelope: input.onsetEnvelope,
      phaseEnvelope,
      times: input.times,
      onsetPeaks,
      kickTimes,
    });
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }
  for (
    let bpm = bestBpm - 0.06;
    bpm <= bestBpm + 0.06 + 1e-6;
    bpm += 0.001
  ) {
    const score = tempoRefinementScore({
      bpm,
      durationSeconds: input.durationSeconds,
      onsetEnvelope: input.onsetEnvelope,
      phaseEnvelope,
      times: input.times,
      onsetPeaks,
      kickTimes,
    });
    if (score > bestScore) {
      bestScore = score;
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

  const locked =
    beats.length > 0
      ? phaseLockBeatGrid({
          beats,
          kickTimes: input.kickTimes ?? [],
          intervalSeconds,
          durationSeconds: input.durationSeconds,
        })
      : input.beats;

  return {
    originSeconds,
    intervalSeconds,
    beats: locked.length > 0 ? locked : input.beats,
  };
}

function phaseLockBeatGrid(input: {
  beats: number[];
  kickTimes: number[];
  intervalSeconds: number;
  durationSeconds: number;
}): number[] {
  if (input.kickTimes.length < 24 || input.beats.length < 32) {
    return input.beats;
  }
  const corrected = [...input.beats];
  const phraseBeats = 32;
  for (
    let anchor = phraseBeats;
    anchor < corrected.length;
    anchor += phraseBeats
  ) {
    const center = corrected[anchor] ?? 0;
    const window = input.intervalSeconds * 0.22;
    const localKicks = input.kickTimes.filter(
      (time) => Math.abs(time - center) < window * 4,
    );
    if (localKicks.length < 4) {
      continue;
    }
    const offsets = localKicks.map((time) => {
      const nearestIndex = Math.round(
        (time - (corrected[0] ?? 0)) / input.intervalSeconds,
      );
      const gridTime =
        (corrected[0] ?? 0) + nearestIndex * input.intervalSeconds;
      return time - gridTime;
    });
    offsets.sort((a, b) => a - b);
    const medianOffset = offsets[Math.floor(offsets.length / 2)] ?? 0;
    if (Math.abs(medianOffset) > input.intervalSeconds * 0.08) {
      continue;
    }
    const span = Math.min(phraseBeats, corrected.length - anchor);
    for (let cursor = anchor; cursor < anchor + span; cursor += 1) {
      const blend = (cursor - anchor + 1) / span;
      corrected[cursor] = Number(
        ((corrected[cursor] ?? 0) + medianOffset * blend * 0.35).toFixed(4),
      );
    }
  }
  return corrected;
}

export function kickAlignedEnvelope(features: FrameFeatures): number[] {
  return kickEnvelope(features);
}
