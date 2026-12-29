import type { FrameFeatures } from "@/audio/analysis/features";
import { checkerboardNoveltyScores } from "@/audio/analysis/ssmNovelty";
import type { VocalRegion } from "@/audio/types";

export interface BassDip {
  startSeconds: number;
  endSeconds: number;
  kind: "pre-drop" | "in-drop-cut";
}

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

function pushBarSlice(input: {
  samples: Float32Array;
  sampleRate: number;
  durationSeconds: number;
  features: FrameFeatures;
  vocalRegions: VocalRegion[];
  kickTimes: number[];
  clampedStart: number;
  endSeconds: number;
  index: number;
}): BarFeatures | null {
  const { clampedStart, endSeconds } = input;
  if (endSeconds - clampedStart < 0.2) {
    return null;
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
  const kicks = input.kickTimes.filter(
    (time) => time >= clampedStart && time < endSeconds,
  ).length;
  return {
    index: input.index,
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
    vocal: vocalOccupancy(input.vocalRegions, clampedStart, endSeconds),
    slope: 0,
  };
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
  downbeatTimes?: number[];
}): BarFeatures[] {
  const vocalRegions = input.vocalRegions ?? [];
  const kickTimes = input.kickTimes ?? [];
  const downbeatStarts = (input.downbeatTimes ?? [])
    .filter((time) => time >= 0 && time < input.durationSeconds - 0.05)
    .sort((a, b) => a - b);

  const barLength = Math.max(0.4, input.intervalSeconds * 4);
  const bars: BarFeatures[] = [];

  if (downbeatStarts.length >= 2) {
    let index = 0;
    for (let cursor = 0; cursor < downbeatStarts.length; cursor += 1) {
      const clampedStart = downbeatStarts[cursor] ?? 0;
      const next = downbeatStarts[cursor + 1] ?? input.durationSeconds;
      const endSeconds = Math.min(input.durationSeconds, next);
      const bar = pushBarSlice({
        samples: input.samples,
        sampleRate: input.sampleRate,
        durationSeconds: input.durationSeconds,
        features: input.features,
        vocalRegions,
        kickTimes,
        clampedStart: Math.max(0, clampedStart),
        endSeconds,
        index,
      });
      if (bar) {
        bars.push(bar);
        index += 1;
      }
    }
  } else {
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
      const bar = pushBarSlice({
        samples: input.samples,
        sampleRate: input.sampleRate,
        durationSeconds: input.durationSeconds,
        features: input.features,
        vocalRegions,
        kickTimes,
        clampedStart,
        endSeconds,
        index,
      });
      if (bar) {
        bars.push(bar);
        index += 1;
      }
    }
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

function novelty(bars: BarFeatures[]): number[] {
  const ssmScores = checkerboardNoveltyScores(bars);
  return ssmScores.map((score, index) => {
    const bar = bars[index];
    const previous = bars[index - 1];
    const frameDelta =
      !previous || !bar
        ? 0
        : Math.abs(bar.rms - previous.rms) * 0.55 +
          Math.abs(bar.low - previous.low) * 0.35 +
          Math.abs(bar.vocal - previous.vocal) * 0.2;
    return score + frameDelta;
  });
}

function crestDb(bar: BarFeatures): number {
  return 20 * Math.log10(Math.max(bar.crest, 1e-9));
}

function musicBarMask(bars: BarFeatures[], durationSeconds: number): boolean[] {
  const silence = trailingSilenceStart(bars, durationSeconds);
  const musicEnd = silence ?? bars.at(-1)?.endSeconds ?? durationSeconds;
  return bars.map((bar) => bar.startSeconds < musicEnd - 1);
}

function crestThresholdFromLoudBars(
  crestDbValues: number[],
  loudMask: boolean[],
): number {
  const selected = crestDbValues
    .filter((_, index) => loudMask[index])
    .sort((a, b) => a - b);
  if (selected.length < 4) {
    return percentile(selected, 0.4);
  }
  let maxGap = 0;
  let gapIndex = 0;
  for (let index = 0; index < selected.length - 1; index += 1) {
    const gap = (selected[index + 1] ?? 0) - (selected[index] ?? 0);
    if (gap > maxGap) {
      maxGap = gap;
      gapIndex = index;
    }
  }
  if (maxGap >= 1.2) {
    return ((selected[gapIndex] ?? 0) + (selected[gapIndex + 1] ?? 0)) / 2;
  }
  return percentile(selected, 0.38);
}

function bridgeDropMask(mask: boolean[], maxGapBars: number): boolean[] {
  const bridged = [...mask];
  let index = 0;
  while (index < bridged.length) {
    if (!bridged[index]) {
      index += 1;
      continue;
    }
    let end = index;
    while (end < bridged.length && bridged[end]) {
      end += 1;
    }
    let cursor = end;
    while (cursor < bridged.length) {
      let nextRun = cursor;
      while (nextRun < bridged.length && !bridged[nextRun]) {
        nextRun += 1;
      }
      const gap = nextRun - end;
      if (gap > maxGapBars) {
        break;
      }
      let runEnd = nextRun;
      while (runEnd < bridged.length && bridged[runEnd]) {
        runEnd += 1;
      }
      for (let fill = end; fill < runEnd; fill += 1) {
        bridged[fill] = true;
      }
      end = runEnd;
      cursor = runEnd;
    }
    index = end;
  }
  return bridged;
}

function dropGroupsFromMask(
  mask: boolean[],
): Array<{ start: number; end: number }> {
  const groups: Array<{ start: number; end: number }> = [];
  let runStart: number | null = null;
  for (let index = 0; index < mask.length; index += 1) {
    if (mask[index]) {
      if (runStart === null) {
        runStart = index;
      }
    } else if (runStart !== null) {
      groups.push({ start: runStart, end: index - 1 });
      runStart = null;
    }
  }
  if (runStart !== null) {
    groups.push({ start: runStart, end: mask.length - 1 });
  }
  return groups.filter((group) => group.end - group.start + 1 >= 4);
}

function lowMidContrast(
  bars: BarFeatures[],
  index: number,
  window = 2,
): number {
  if (index - window < 0 || index + window > bars.length) {
    return 0;
  }
  let beforeSum = 0;
  let afterSum = 0;
  for (let cursor = index - window; cursor < index; cursor += 1) {
    beforeSum += bars[cursor]?.lowMid ?? 0;
  }
  for (let cursor = index; cursor < index + window; cursor += 1) {
    afterSum += bars[cursor]?.lowMid ?? 0;
  }
  return afterSum / window - beforeSum / window;
}

function findTensionBreakBar(
  bars: BarFeatures[],
  dropBarIndex: number,
  lowRef: number,
): number {
  let breakBar = dropBarIndex;
  const quietLow = lowRef * 0.22;
  for (
    let index = Math.min(dropBarIndex - 1, bars.length - 1);
    index >= Math.max(0, dropBarIndex - 4);
    index -= 1
  ) {
    if ((bars[index]?.low ?? 0) < quietLow) {
      breakBar = index;
    }
  }
  while (breakBar - 1 >= 0 && (bars[breakBar - 1]?.low ?? 0) < quietLow) {
    breakBar -= 1;
  }
  return breakBar;
}

export function beatLowEnvelope(
  beats: number[],
  features: FrameFeatures,
): number[] {
  return beats.map((beat) => {
    let sum = 0;
    let count = 0;
    for (let index = 0; index < features.times.length; index += 1) {
      const time = features.times[index] ?? 0;
      if (time >= beat - 0.05 && time <= beat + 0.08) {
        sum += features.lowFrequencyEnergy[index] ?? 0;
        count += 1;
      }
    }
    return count > 0 ? sum / count : 0;
  });
}

export function detectDropRanges(
  bars: BarFeatures[],
  context?: {
    durationSeconds: number;
    beats?: number[];
    bassOn?: boolean[];
  },
): TimeRange[] {
  if (bars.length < 4) {
    return [];
  }

  const durationSeconds =
    context?.durationSeconds ?? bars.at(-1)?.endSeconds ?? 0;
  const musicMask = musicBarMask(bars, durationSeconds);
  const musicBars = bars.filter((_, index) => musicMask[index]);
  if (musicBars.length < 4) {
    return [];
  }

  const loudRef = percentile(
    musicBars.map((bar) => bar.rmsDb),
    0.95,
  );
  const lowRef = percentile(
    musicBars.map((bar) => bar.low),
    0.9,
  );
  const crestValues = bars.map((bar) => crestDb(bar));
  const loudMask = bars.map(
    (bar, index) => musicMask[index] && bar.rmsDb > loudRef - 8,
  );
  const crestThr = crestThresholdFromLoudBars(crestValues, loudMask);

  let dropMask = bars.map(
    (bar, index) =>
      musicMask[index] &&
      crestValues[index] < crestThr &&
      bar.rmsDb > loudRef - 1.6 &&
      bar.low > lowRef * 0.68 &&
      bar.low + bar.lowMid * 0.35 > lowRef * 0.72,
  );
  dropMask = bridgeDropMask(dropMask, 2);

  let groups = dropGroupsFromMask(dropMask);
  if (groups.length === 0) {
    const fallbackMask = bars.map(
      (bar, index) =>
        musicMask[index] &&
        bar.rmsDb >= loudRef - 3 &&
        bar.low >= lowRef * 0.45 &&
        crestValues[index] <= crestThr + 2,
    );
    groups = dropGroupsFromMask(bridgeDropMask(fallbackMask, 1));
  }

  const ranges: TimeRange[] = [];
  for (const group of groups) {
    const first = bars[group.start];
    const last = bars[group.end];
    if (!first || !last) {
      continue;
    }
    let startSeconds = first.startSeconds;
    if (context?.beats && context.bassOn) {
      const beatStartIndex = group.start * 4;
      for (
        let beatIndex = beatStartIndex;
        beatIndex < Math.min(beatStartIndex + 4, context.bassOn.length);
        beatIndex += 1
      ) {
        if (context.bassOn[beatIndex]) {
          startSeconds = context.beats[beatIndex] ?? startSeconds;
          break;
        }
      }
    }
    ranges.push({
      startSeconds,
      endSeconds: last.endSeconds,
    });
  }

  return extendDropRanges(bars, mergeNearbyRanges(ranges, 1.6));
}

export function detectBassDips(input: {
  beats: number[];
  beatLow: number[];
  beatPeriod: number;
  musicEndSeconds: number;
  dropRanges: TimeRange[];
}): BassDip[] {
  const dips: BassDip[] = [];
  if (input.beats.length < 8 || input.beatLow.length !== input.beats.length) {
    return dips;
  }

  const active = input.beatLow.filter(
    (_, index) => (input.beats[index] ?? 0) < input.musicEndSeconds,
  );
  if (active.length < 8) {
    return dips;
  }
  const beatIndexAt = (timeSeconds: number, fallback: number): number => {
    const found = input.beats.findIndex((beat) => beat >= timeSeconds);
    return found < 0 ? fallback : found;
  };
  const dropRanges = input.dropRanges.map((range) => ({
    startBeat: beatIndexAt(range.startSeconds - 0.02, input.beats.length),
    endBeat: beatIndexAt(range.endSeconds - 0.02, input.beats.length),
  }));

  const inDrop = (beatIndex: number): boolean =>
    dropRanges.some(
      (range) =>
        range.startBeat >= 0 &&
        range.endBeat >= 0 &&
        beatIndex >= range.startBeat &&
        beatIndex < range.endBeat,
    );

  for (let index = 4; index < input.beats.length - 4; index += 1) {
    const beatTime = input.beats[index] ?? 0;
    if (beatTime >= input.musicEndSeconds) {
      break;
    }
    const previous = median(input.beatLow.slice(index - 4, index));
    const current = input.beatLow[index] ?? 0;
    if (current >= previous * 0.2 || previous <= 1e-9) {
      continue;
    }
    let end = index;
    while (
      end < input.beats.length - 1 &&
      (input.beatLow[end] ?? 0) < previous * 0.32
    ) {
      end += 1;
    }
    if (end - index > 6) {
      index = end;
      continue;
    }
    const future = median(
      input.beatLow.slice(end, Math.min(end + 3, input.beats.length)),
    );
    const duration =
      (input.beats[end] ?? beatTime) - (input.beats[index] ?? beatTime);
    if (duration < 0.08) {
      continue;
    }
    // Tech-house grooves punch bass out for one or two beats; a real in-drop
    // cut stays down for about a bar before the hit returns.
    if (inDrop(index) && duration < input.beatPeriod * 3.5) {
      index = Math.max(end, index);
      continue;
    }
    if (inDrop(index) && future >= previous * 0.72) {
      dips.push({
        startSeconds: beatTime,
        endSeconds: input.beats[end] ?? beatTime,
        kind: "in-drop-cut",
      });
    } else if (!inDrop(index) && future >= previous * 2) {
      dips.push({
        startSeconds: beatTime,
        endSeconds: input.beats[end] ?? beatTime,
        kind: "pre-drop",
      });
    }
    index = Math.max(end, index);
  }

  return dips;
}

function median(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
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
  durationSeconds?: number,
): TimeRange[] {
  if (bars.length < 4 || drops.length === 0) {
    return [];
  }

  const musicMask = musicBarMask(
    bars,
    durationSeconds ?? bars.at(-1)?.endSeconds ?? 0,
  );
  const lowRef = percentile(
    bars.filter((_, index) => musicMask[index]).map((bar) => bar.low),
    0.9,
  );
  const ranges: TimeRange[] = [];

  drops.forEach((drop, dropIndex) => {
    const previousDropEndBar =
      dropIndex === 0
        ? -1
        : bars.findIndex(
            (bar) =>
              bar.endSeconds >= (drops[dropIndex - 1]?.endSeconds ?? 0) - 0.05,
          );
    const dropBarIndex = bars.findIndex(
      (bar) => bar.startSeconds >= drop.startSeconds - 0.05,
    );
    if (dropBarIndex < 2) {
      return;
    }

    const tensionBreak = findTensionBreakBar(bars, dropBarIndex, lowRef);
    const previousEndSeconds =
      dropIndex === 0 ? 0 : (drops[dropIndex - 1]?.endSeconds ?? 0);
    const searchLow = Math.max(previousDropEndBar + 2, dropBarIndex - 12, 1);
    const searchHigh =
      tensionBreak < dropBarIndex ? tensionBreak : dropBarIndex;

    let bestIndex = Math.max(searchLow, dropBarIndex - 8);
    let found = false;
    for (let index = searchLow; index < searchHigh; index += 1) {
      const bar = bars[index];
      if (!bar || bar.startSeconds < previousEndSeconds + 0.4) {
        continue;
      }
      const contrast = lowMidContrast(bars, index, 2);
      if (contrast < -0.035 && dropBarIndex - index >= 6) {
        bestIndex = index;
        found = true;
        break;
      }
    }
    if (!found) {
      for (let index = searchLow; index < searchHigh - 8; index += 1) {
        const slice = bars.slice(index, index + 8);
        if (slice.length < 8) {
          continue;
        }
        const meanSlope =
          slice.reduce((sum, bar) => sum + bar.slope, 0) / slice.length;
        const meanHigh =
          slice.reduce((sum, bar) => sum + bar.high, 0) / slice.length;
        if (meanSlope > 0.022 && meanHigh > 0.2 && dropBarIndex - index >= 8) {
          bestIndex = index;
          found = true;
          break;
        }
      }
    }
    if (!found) {
      let bestContrast = Infinity;
      for (let index = searchLow; index < searchHigh; index += 1) {
        const contrast = lowMidContrast(bars, index, 2);
        if (contrast < bestContrast) {
          bestContrast = contrast;
          bestIndex = index;
        }
      }
    }
    bestIndex = Math.min(bestIndex, Math.max(searchLow, dropBarIndex - 2));

    const startSeconds = Math.max(
      previousEndSeconds,
      bars[bestIndex]?.startSeconds ?? drop.startSeconds,
    );
    const length = drop.startSeconds - startSeconds;
    if (length >= 2.8 && length <= 32) {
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
