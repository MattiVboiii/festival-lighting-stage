import type { FrameFeatures } from "@/audio/analysis/features";
import type { VocalRegion } from "@/audio/types";

export interface BarFeatures {
  index: number;
  startSeconds: number;
  endSeconds: number;
  rms: number;
  rmsDb: number;
  crest: number;
  low: number;
  lowMid: number;
  high: number;
  flux: number;
  onset: number;
  vocal: number;
  slope: number;
}

export interface TimeRange {
  startSeconds: number;
  endSeconds: number;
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

function toDb(value: number): number {
  return 20 * Math.log10(Math.max(value, 1e-9));
}

function averageFeature(
  values: number[],
  times: number[],
  startSeconds: number,
  endSeconds: number,
): number {
  let sum = 0;
  let count = 0;
  for (let index = 0; index < times.length; index += 1) {
    const time = times[index] ?? 0;
    if (time >= startSeconds && time < endSeconds) {
      sum += values[index] ?? 0;
      count += 1;
    }
  }
  return count > 0 ? sum / count : 0;
}

function vocalOccupancy(
  vocals: VocalRegion[],
  startSeconds: number,
  endSeconds: number,
): number {
  const duration = Math.max(0.001, endSeconds - startSeconds);
  let covered = 0;
  for (const region of vocals) {
    const start = Math.max(startSeconds, region.startSeconds);
    const end = Math.min(endSeconds, region.endSeconds);
    if (end > start) {
      covered += end - start;
    }
  }
  return Math.max(0, Math.min(1, covered / duration));
}

export function extractBarFeatures(input: {
  samples: Float32Array;
  sampleRate: number;
  durationSeconds: number;
  originSeconds: number;
  intervalSeconds: number;
  features: FrameFeatures;
  vocalRegions?: VocalRegion[];
  kickTimes?: number[];
}): BarFeatures[] {
  const barLength = Math.max(0.4, input.intervalSeconds * 4);
  const bars: BarFeatures[] = [];
  let startSeconds = input.originSeconds;
  while (startSeconds - barLength >= 0) {
    startSeconds -= barLength;
  }

  let index = 0;
  for (
    let start = startSeconds;
    start < input.durationSeconds - 0.05;
    start += barLength
  ) {
    const clampedStart = Math.max(0, start);
    const endSeconds = Math.min(input.durationSeconds, start + barLength);
    if (endSeconds - clampedStart < 0.2) {
      continue;
    }

    const sampleStart = Math.max(
      0,
      Math.floor(clampedStart * input.sampleRate),
    );
    const sampleEnd = Math.min(
      input.samples.length,
      Math.ceil(endSeconds * input.sampleRate),
    );
    let squareSum = 0;
    let peak = 0;
    for (let cursor = sampleStart; cursor < sampleEnd; cursor += 1) {
      const sample = input.samples[cursor] ?? 0;
      squareSum += sample * sample;
      peak = Math.max(peak, Math.abs(sample));
    }
    const count = Math.max(1, sampleEnd - sampleStart);
    const rms = Math.sqrt(squareSum / count);
    const kicks = (input.kickTimes ?? []).filter(
      (time) => time >= clampedStart && time < endSeconds,
    ).length;
    bars.push({
      index,
      startSeconds: clampedStart,
      endSeconds,
      rms,
      rmsDb: toDb(rms),
      crest: rms > 1e-9 ? peak / rms : 0,
      low: averageFeature(
        input.features.lowFrequencyEnergy,
        input.features.times,
        clampedStart,
        endSeconds,
      ),
      lowMid: averageFeature(
        input.features.lowMidFrequencyEnergy,
        input.features.times,
        clampedStart,
        endSeconds,
      ),
      high: averageFeature(
        input.features.highFrequencyEnergy,
        input.features.times,
        clampedStart,
        endSeconds,
      ),
      flux: averageFeature(
        input.features.spectralFlux,
        input.features.times,
        clampedStart,
        endSeconds,
      ),
      onset: kicks / Math.max(0.001, endSeconds - clampedStart),
      vocal: vocalOccupancy(input.vocalRegions ?? [], clampedStart, endSeconds),
      slope: 0,
    });
    index += 1;
  }

  const lowPeak = Math.max(...bars.map((bar) => bar.low), 1e-9);
  const lowMidPeak = Math.max(...bars.map((bar) => bar.lowMid), 1e-9);
  const highPeak = Math.max(...bars.map((bar) => bar.high), 1e-9);
  const fluxPeak = Math.max(...bars.map((bar) => bar.flux), 1e-9);
  const rmsPeak = Math.max(...bars.map((bar) => bar.rms), 1e-9);
  return bars.map((bar, barIndex) => {
    const previous = bars[Math.max(0, barIndex - 2)];
    return {
      ...bar,
      rms: bar.rms / rmsPeak,
      low: bar.low / lowPeak,
      lowMid: bar.lowMid / lowMidPeak,
      high: bar.high / highPeak,
      flux: bar.flux / fluxPeak,
      slope: bar.rms / rmsPeak - (previous?.rms ?? bar.rms) / rmsPeak,
    };
  });
}

function mergeBarRuns(
  bars: BarFeatures[],
  mask: boolean[],
  minBars: number,
): TimeRange[] {
  const ranges: TimeRange[] = [];
  let runStart: number | null = null;

  const flush = (endIndex: number) => {
    if (runStart === null) {
      return;
    }
    if (endIndex - runStart + 1 >= minBars) {
      const first = bars[runStart];
      const last = bars[endIndex];
      if (first && last) {
        ranges.push({
          startSeconds: first.startSeconds,
          endSeconds: last.endSeconds,
        });
      }
    }
    runStart = null;
  };

  for (let index = 0; index < bars.length; index += 1) {
    if (mask[index]) {
      if (runStart === null) {
        runStart = index;
      }
    } else if (runStart !== null) {
      flush(index - 1);
    }
  }
  if (runStart !== null) {
    flush(bars.length - 1);
  }
  return ranges;
}

function novelty(bars: BarFeatures[]): number[] {
  return bars.map((bar, index) => {
    const previous = bars[index - 1];
    if (!previous) {
      return 0;
    }
    return (
      Math.abs(bar.rms - previous.rms) * 1.5 +
      Math.abs(bar.low - previous.low) * 1.2 +
      Math.abs(bar.high - previous.high) * 0.6 +
      Math.abs(bar.onset - previous.onset) * 0.25 +
      Math.abs(bar.vocal - previous.vocal) * 0.4
    );
  });
}

export function detectDropRanges(bars: BarFeatures[]): TimeRange[] {
  if (bars.length < 4) {
    return [];
  }

  const energyHigh = percentile(
    bars.map((bar) => bar.rms),
    0.72,
  );
  const lowHigh = percentile(
    bars.map((bar) => bar.low),
    0.62,
  );
  const onsetHigh = percentile(
    bars.map((bar) => bar.onset),
    0.55,
  );
  const bodyEnergy = percentile(
    bars.map((bar) => bar.rms),
    0.5,
  );

  const mask = bars.map((bar, index) => {
    const previous = bars[Math.max(0, index - 2)];
    const jumped =
      bar.rms >= (previous?.rms ?? 0) + 0.08 ||
      bar.low >= (previous?.low ?? 0) + 0.1;
    const driving =
      bar.rms >= Math.max(energyHigh * 0.9, bodyEnergy + 0.08) &&
      bar.low >= lowHigh * 0.88 &&
      (bar.onset >= onsetHigh * 0.55 || bar.flux >= 0.32);
    return (
      driving ||
      (jumped && bar.rms >= energyHigh * 0.9 && bar.low >= lowHigh * 0.88)
    );
  });

  for (let index = 1; index < mask.length - 1; index += 1) {
    if (
      !mask[index] &&
      mask[index - 1] &&
      (mask[index + 1] || mask[index + 2])
    ) {
      mask[index] = true;
    }
  }
  for (let index = 1; index < mask.length - 2; index += 1) {
    if (
      !mask[index] &&
      !mask[index + 1] &&
      mask[index - 1] &&
      mask[index + 2]
    ) {
      mask[index] = true;
      mask[index + 1] = true;
    }
  }

  const ranges = extendDropRanges(
    bars,
    mergeNearbyRanges(mergeBarRuns(bars, mask, 2), 2.8),
  );
  if (ranges.length > 0) {
    return ranges;
  }

  const loud = percentile(
    bars.map((bar) => bar.rmsDb),
    0.88,
  );
  const fallback = bars.map(
    (bar) =>
      bar.rmsDb >= loud - 1.8 &&
      bar.low >=
        percentile(
          bars.map((entry) => entry.low),
          0.5,
        ),
  );
  return extendDropRanges(
    bars,
    mergeNearbyRanges(mergeBarRuns(bars, fallback, 2), 2.8),
  );
}

function extendDropRanges(
  bars: BarFeatures[],
  ranges: TimeRange[],
): TimeRange[] {
  return ranges.map((range) => {
    let startIndex = bars.findIndex(
      (bar) => Math.abs(bar.startSeconds - range.startSeconds) < 0.05,
    );
    let endIndex = bars.findIndex(
      (bar) => Math.abs(bar.endSeconds - range.endSeconds) < 0.05,
    );
    if (startIndex < 0) {
      startIndex = bars.findIndex(
        (bar) => bar.startSeconds >= range.startSeconds - 0.05,
      );
    }
    if (endIndex < 0) {
      endIndex = bars.findIndex(
        (bar) => bar.endSeconds >= range.endSeconds - 0.05,
      );
    }
    if (startIndex < 0 || endIndex < 0) {
      return range;
    }
    const dropRms =
      bars
        .slice(startIndex, endIndex + 1)
        .reduce((sum, bar) => sum + bar.rms, 0) /
      Math.max(1, endIndex - startIndex + 1);
    while (startIndex > 0) {
      const previous = bars[startIndex - 1];
      if (!previous || previous.rms < dropRms * 0.78 || previous.low < 0.45) {
        break;
      }
      startIndex -= 1;
    }
    while (endIndex < bars.length - 1) {
      const next = bars[endIndex + 1];
      if (!next || next.rms < dropRms * 0.78 || next.low < 0.45) {
        break;
      }
      endIndex += 1;
    }
    return {
      startSeconds: bars[startIndex]?.startSeconds ?? range.startSeconds,
      endSeconds: bars[endIndex]?.endSeconds ?? range.endSeconds,
    };
  });
}

function mergeNearbyRanges(
  ranges: TimeRange[],
  maxGapSeconds: number,
): TimeRange[] {
  const merged: TimeRange[] = [];
  for (const range of ranges) {
    const previous = merged.at(-1);
    if (previous && range.startSeconds - previous.endSeconds <= maxGapSeconds) {
      previous.endSeconds = range.endSeconds;
      continue;
    }
    merged.push({ ...range });
  }
  return merged;
}

export function detectBuildupRanges(
  bars: BarFeatures[],
  drops: TimeRange[],
): TimeRange[] {
  const ranges: TimeRange[] = [];

  drops.forEach((drop, dropIndex) => {
    const previousEnd =
      dropIndex === 0 ? 0 : (drops[dropIndex - 1]?.endSeconds ?? 0);
    const dropBarIndex = bars.findIndex(
      (bar) => bar.startSeconds >= drop.startSeconds - 0.05,
    );
    if (dropBarIndex < 2) {
      return;
    }

    const searchFrom = Math.max(1, dropBarIndex - 16);
    const dropRms = bars[dropBarIndex]?.rms ?? 1;
    let startIndex = Math.max(searchFrom, dropBarIndex - 8);
    for (let index = dropBarIndex - 1; index >= searchFrom; index -= 1) {
      const bar = bars[index];
      const next = bars[index + 1];
      if (!bar || bar.startSeconds < previousEnd + 0.4) {
        break;
      }
      const risingTowardDrop =
        (next?.rms ?? bar.rms) >= bar.rms - 0.01 &&
        bar.rms < dropRms * 0.94 &&
        (bar.high >= 0.22 || bar.slope > 0.015 || bar.flux >= 0.28);
      if (risingTowardDrop) {
        startIndex = index;
      } else if (dropBarIndex - index >= 4) {
        break;
      }
    }

    const startSeconds = Math.max(
      previousEnd,
      bars[startIndex]?.startSeconds ?? drop.startSeconds,
    );
    const length = drop.startSeconds - startSeconds;
    if (length >= 3.5 && length <= 28) {
      ranges.push({ startSeconds, endSeconds: drop.startSeconds });
    }
  });

  return ranges;
}

export function trailingSilenceStart(
  bars: BarFeatures[],
  durationSeconds: number,
): number | null {
  if (bars.length === 0) {
    return null;
  }
  const loud = percentile(
    bars.map((bar) => bar.rms),
    0.9,
  );
  let start: number | null = null;
  for (let index = bars.length - 1; index >= 0; index -= 1) {
    const bar = bars[index];
    if (!bar || bar.rms > Math.max(0.04, loud * 0.12)) {
      break;
    }
    start = bar.startSeconds;
  }
  if (
    start === null ||
    durationSeconds - start < 1.2 ||
    durationSeconds - start > 12
  ) {
    return null;
  }
  return start;
}

export function barNoveltyPeaks(bars: BarFeatures[]): number[] {
  const scores = novelty(bars);
  const threshold =
    scores.reduce((sum, value) => sum + value, 0) / Math.max(1, scores.length) +
    0.08;
  const peaks: number[] = [];
  for (let index = 2; index < bars.length - 2; index += 1) {
    const score = scores[index] ?? 0;
    if (score < threshold) {
      continue;
    }
    if (score < (scores[index - 1] ?? 0) || score < (scores[index + 1] ?? 0)) {
      continue;
    }
    peaks.push(bars[index]?.startSeconds ?? 0);
  }
  return peaks;
}
