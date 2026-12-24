import type { FrameFeatures } from "@/audio/analysis/features";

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

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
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

export function extractBarFeatures(input: {
  samples: Float32Array;
  sampleRate: number;
  durationSeconds: number;
  originSeconds: number;
  intervalSeconds: number;
  features: FrameFeatures;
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
    });
    index += 1;
  }

  const lowPeak = Math.max(...bars.map((bar) => bar.low), 1e-9);
  const lowMidPeak = Math.max(...bars.map((bar) => bar.lowMid), 1e-9);
  const highPeak = Math.max(...bars.map((bar) => bar.high), 1e-9);
  return bars.map((bar) => ({
    ...bar,
    low: bar.low / lowPeak,
    lowMid: bar.lowMid / lowMidPeak,
    high: bar.high / highPeak,
  }));
}

function crestThreshold(crests: number[]): number {
  if (crests.length === 0) {
    return 0;
  }
  const sorted = [...crests].sort((a, b) => a - b);
  let bestGap = 0;
  let threshold = percentile(sorted, 0.5);
  for (let index = 1; index < sorted.length; index += 1) {
    const gap = (sorted[index] ?? 0) - (sorted[index - 1] ?? 0);
    if (gap > bestGap) {
      bestGap = gap;
      threshold = ((sorted[index] ?? 0) + (sorted[index - 1] ?? 0)) / 2;
    }
  }
  return bestGap >= 0.35 ? threshold : percentile(sorted, 0.45);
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

export function detectDropRanges(bars: BarFeatures[]): TimeRange[] {
  if (bars.length < 4) {
    return [];
  }

  const loudReference = percentile(
    bars.map((bar) => bar.rmsDb),
    0.95,
  );
  const loudBars = bars.filter((bar) => bar.rmsDb >= loudReference - 2.5);
  if (loudBars.length < 3) {
    return [];
  }

  const threshold = crestThreshold(loudBars.map((bar) => bar.crest));
  const lowFloor = percentile(
    bars.map((bar) => bar.low),
    0.45,
  );
  const mask = bars.map(
    (bar) =>
      bar.rmsDb >= loudReference - 2.5 &&
      bar.crest <= threshold &&
      bar.low >= lowFloor,
  );

  for (let index = 1; index < mask.length - 1; index += 1) {
    if (
      !mask[index] &&
      mask[index - 1] &&
      (mask[index + 1] || mask[index + 2])
    ) {
      mask[index] = true;
    }
  }

  return mergeBarRuns(bars, mask, 3);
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

    const tensionBars = bars.slice(Math.max(0, dropBarIndex - 3), dropBarIndex);
    const dropLow = average(
      bars
        .filter(
          (bar) =>
            bar.startSeconds >= drop.startSeconds &&
            bar.startSeconds < drop.endSeconds,
        )
        .map((bar) => bar.low),
    );
    const tensionLow = average(tensionBars.map((bar) => bar.low));
    const hasTension = tensionBars.length > 0 && tensionLow < dropLow * 0.72;
    const tensionIndex = hasTension
      ? Math.max(0, dropBarIndex - 3)
      : dropBarIndex;
    const searchFrom = Math.max(2, dropBarIndex - 16);
    const searchUntil = Math.max(searchFrom, tensionIndex);
    let bestIndex = -1;
    let bestDrop = 0;

    for (let index = searchFrom; index < searchUntil; index += 1) {
      if ((bars[index]?.startSeconds ?? 0) < previousEnd + 1) {
        continue;
      }
      const before = average([
        bars[index - 2]?.lowMid ?? 0,
        bars[index - 1]?.lowMid ?? 0,
      ]);
      const after = average([
        bars[index]?.lowMid ?? 0,
        bars[index + 1]?.lowMid ?? bars[index]?.lowMid ?? 0,
      ]);
      const contrast = before - after;
      if (contrast > bestDrop) {
        bestDrop = contrast;
        bestIndex = index;
      }
    }

    let startSeconds =
      bestIndex >= 0 && bestDrop >= 0.05
        ? (bars[bestIndex]?.startSeconds ?? drop.startSeconds)
        : null;
    if (startSeconds === null && hasTension) {
      startSeconds =
        bars[Math.max(0, dropBarIndex - 8)]?.startSeconds ?? drop.startSeconds;
    }
    if (startSeconds === null) {
      return;
    }

    startSeconds = Math.max(previousEnd, startSeconds);
    if (drop.startSeconds - startSeconds > 22) {
      startSeconds = drop.startSeconds - 22;
    }
    if (drop.startSeconds - startSeconds >= 4) {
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
    if (!bar || bar.rms > Math.max(0.01, loud * 0.08)) {
      break;
    }
    start = bar.startSeconds;
  }
  if (
    start === null ||
    durationSeconds - start < 1.2 ||
    durationSeconds - start > 8
  ) {
    return null;
  }
  return start;
}
