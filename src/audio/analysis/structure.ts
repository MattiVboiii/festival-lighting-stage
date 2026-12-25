import type { BarFeatures, TimeRange } from "@/audio/analysis/bars";
import type { SongSection, SongSectionKind, VocalRegion } from "@/audio/types";
import { createId } from "@/core/ids";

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

function section(
  kind: SongSectionKind,
  startSeconds: number,
  endSeconds: number,
  confidence: number,
): SongSection {
  return {
    id: createId("sec"),
    kind,
    startSeconds,
    endSeconds,
    confidence,
    labelSource: "detected",
  };
}

function mergeAdjacent(sections: SongSection[]): SongSection[] {
  const merged: SongSection[] = [];
  for (const entry of sections) {
    const previous = merged.at(-1);
    if (previous && previous.kind === entry.kind) {
      previous.endSeconds = entry.endSeconds;
      previous.confidence = Math.max(previous.confidence, entry.confidence);
      continue;
    }
    merged.push({ ...entry });
  }
  return merged;
}

function barIndexAt(bars: BarFeatures[], timeSeconds: number): number {
  for (let index = 0; index < bars.length; index += 1) {
    const bar = bars[index];
    if (!bar) {
      continue;
    }
    if (timeSeconds >= bar.startSeconds - 0.02 && timeSeconds < bar.endSeconds) {
      return index;
    }
  }
  return bars.findIndex((bar) => bar.startSeconds >= timeSeconds) ?? bars.length - 1;
}

export function dropsAlignedToBuildups(
  buildups: TimeRange[],
  drops: TimeRange[],
): TimeRange[] {
  const aligned: TimeRange[] = [];
  for (const buildup of buildups) {
    const match = drops.find(
      (drop) =>
        Math.abs(drop.startSeconds - buildup.endSeconds) < 0.85 &&
        drop.startSeconds >= buildup.startSeconds - 0.2,
    );
    if (match) {
      aligned.push(match);
    }
  }
  if (aligned.length > 0) {
    return aligned;
  }
  return drops
    .slice()
    .sort(
      (a, b) =>
        b.endSeconds -
        b.startSeconds -
        (a.endSeconds - a.startSeconds),
    )
    .slice(0, 2);
}

export function filterMajorDropRanges(
  bars: BarFeatures[],
  ranges: TimeRange[],
  buildupRanges: TimeRange[] = [],
): TimeRange[] {
  if (ranges.length === 0) {
    return ranges;
  }
  if (buildupRanges.length > 0) {
    const aligned = dropsAlignedToBuildups(buildupRanges, ranges);
    if (aligned.length > 0) {
      ranges = aligned;
    }
  }

  const scored = ranges.map((range) => {
    const startIndex = Math.max(0, barIndexAt(bars, range.startSeconds));
    const endIndex = Math.max(
      startIndex,
      barIndexAt(bars, range.endSeconds - 0.05),
    );
    const slice = bars.slice(startIndex, endIndex + 1);
    if (slice.length === 0) {
      return { range, score: 0, meanCrest: 99 };
    }
    const meanRmsDb =
      slice.reduce((sum, bar) => sum + bar.rmsDb, 0) / slice.length;
    const meanLow = slice.reduce((sum, bar) => sum + bar.low, 0) / slice.length;
    const meanCrest =
      slice.reduce((sum, bar) => sum + bar.crest, 0) / slice.length;
    const durationBars = slice.length;
    return {
      range,
      score: meanRmsDb * durationBars * (0.55 + meanLow * 0.45),
      meanCrest,
      durationBars,
    };
  });

  const peakScore = Math.max(...scored.map((entry) => entry.score), 1e-9);
  const loudRef = percentile(
    bars.map((bar) => bar.rmsDb),
    0.95,
  );

  return scored
    .filter((entry) => {
      const buildupLeadIn = buildupRanges.some(
        (buildup) =>
          Math.abs(buildup.endSeconds - entry.range.startSeconds) < 0.55,
      );
      if (entry.score < peakScore * (buildupLeadIn ? 0.78 : 0.94)) {
        return false;
      }
      const slice = bars.slice(
        barIndexAt(bars, entry.range.startSeconds),
        barIndexAt(bars, entry.range.endSeconds) + 1,
      );
      const meanRmsDb =
        slice.reduce((sum, bar) => sum + bar.rmsDb, 0) /
        Math.max(1, slice.length);
      if (meanRmsDb < loudRef - (buildupLeadIn ? 3.2 : 2)) {
        return false;
      }
      if ((entry.durationBars ?? 0) < 4) {
        return false;
      }
      if (!buildupLeadIn && meanRmsDb < loudRef - 2.5) {
        return false;
      }
      return true;
    })
    .map((entry) => entry.range)
    .sort((a, b) => a.startSeconds - b.startSeconds);
}

export function isDropLikeBar(bar: BarFeatures, loudRef: number, lowRef: number): boolean {
  return (
    bar.rmsDb >= loudRef - 2.8 &&
    bar.low >= lowRef * 0.62 &&
    bar.crest < 6.5 &&
    bar.onset >= 2.2
  );
}

export function assembleSongSections(input: {
  durationSeconds: number;
  bars: BarFeatures[];
  dropRanges: TimeRange[];
  buildupRanges: TimeRange[];
  vocalRegions: VocalRegion[];
  silenceStart: number | null;
}): SongSection[] {
  const drops = [...input.dropRanges].sort(
    (a, b) => a.startSeconds - b.startSeconds,
  );
  const buildups = [...input.buildupRanges].sort(
    (a, b) => a.startSeconds - b.startSeconds,
  );
  if (drops.length === 0) {
    return [];
  }

  const musicEnd =
    input.silenceStart ?? input.durationSeconds;
  const lowRef = percentile(
    input.bars.map((bar) => bar.low),
    0.9,
  );
  const loudRef = percentile(
    input.bars.map((bar) => bar.rmsDb),
    0.95,
  );
  const lows = input.bars.map((bar) => bar.low);

  const sections: SongSection[] = [];
  let cursor = 0;

  const add = (kind: SongSectionKind, start: number, end: number) => {
    if (end - start > 0.2) {
      sections.push(section(kind, start, end, 0.72));
    }
  };

  drops.forEach((drop, dropIndex) => {
    const buildup = buildups[dropIndex];
    const buStart = buildup?.startSeconds ?? drop.startSeconds;

    if (buStart > cursor + 0.05) {
      if (dropIndex === 0) {
        add("intro", cursor, buStart);
      } else {
        const midStart = cursor;
        const midStartIndex = barIndexAt(input.bars, midStart);
        const buIndex = barIndexAt(input.bars, buStart - 0.05);
        let breakdownStart: number | null = null;
        for (let k = midStartIndex + 2; k < buIndex; k += 1) {
          const bar = input.bars[k];
          if (!bar || bar.startSeconds < midStart + 10) {
            continue;
          }
          if (
            lows[k] < lowRef * 0.34 &&
            (lows[k + 1] ?? lows[k] ?? 0) < lowRef * 0.34 &&
            (lows[k + 2] ?? lows[k] ?? 0) < lowRef * 0.34 &&
            bar.rms < 0.58
          ) {
            breakdownStart = bar.startSeconds;
            break;
          }
        }
        let grooveStart: number | null = null;
        if (breakdownStart !== null) {
          const breakdownIndex = barIndexAt(input.bars, breakdownStart);
          for (let k = breakdownIndex + 2; k < buIndex; k += 1) {
            if (
              lows[k] >= lowRef * 0.5 &&
              (lows[k + 1] ?? lows[k] ?? 0) >= lowRef * 0.48
            ) {
              grooveStart = input.bars[k]?.startSeconds ?? null;
              break;
            }
          }
        }
        if (breakdownStart !== null) {
          if (breakdownStart > midStart + 1.2) {
            add("verse", midStart, breakdownStart);
          }
          add(
            "break",
            breakdownStart > midStart + 1.2 ? breakdownStart : midStart,
            grooveStart ?? buStart,
          );
          if (grooveStart !== null && grooveStart < buStart - 0.25) {
            add("groove", grooveStart, buStart);
          } else if (breakdownStart !== null) {
            let grooveFrom: number | null = null;
            const breakdownIndex = barIndexAt(input.bars, breakdownStart);
            for (let k = buIndex - 1; k > breakdownIndex; k -= 1) {
              const bar = input.bars[k];
              if (!bar) {
                continue;
              }
              if (bar.onset >= 2.2 && lows[k] >= lowRef * 0.42) {
                grooveFrom = bar.startSeconds;
              } else if (grooveFrom !== null) {
                break;
              }
            }
            if (grooveFrom !== null && grooveFrom < buStart - 0.35) {
              const breakEnd = grooveFrom;
              const previousBreak = sections.at(-1);
              if (previousBreak && previousBreak.kind === "break") {
                previousBreak.endSeconds = breakEnd;
              }
              add("groove", grooveFrom, buStart);
            }
          }
        } else {
          const midBars = input.bars.filter(
            (bar) =>
              bar.startSeconds >= midStart && bar.startSeconds < buStart,
          );
          const vocalHeavy = midBars.some((bar) => bar.vocal > 0.28);
          const driving = midBars.some((bar) => isDropLikeBar(bar, loudRef, lowRef));
          if (driving) {
            add("groove", midStart, buStart);
          } else {
            add(vocalHeavy ? "verse" : "melodic", midStart, buStart);
          }
        }
      }
    }

  if (buildup) {
      add("build-up", buStart, drop.startSeconds);
    }
    add("drop", drop.startSeconds, drop.endSeconds);
    cursor = drop.endSeconds;
  });

  const outroStart = cursor;
  const outroEnd = musicEnd;
  if (outroEnd - outroStart > 0.5) {
    add("outro", outroStart, outroEnd);
  }
  if (input.silenceStart !== null && input.durationSeconds - input.silenceStart > 0.2) {
    add("outro", input.silenceStart, input.durationSeconds);
  }

  const merged = mergeAdjacent(sections);
  if (merged[0]) {
    merged[0].startSeconds = 0;
    if (merged[0].kind !== "intro" && drops[0] && merged[0].startSeconds < (buildups[0]?.startSeconds ?? drops[0].startSeconds) - 0.1) {
      merged[0].kind = "intro";
    }
  }
  const last = merged.at(-1);
  if (last) {
    last.endSeconds = input.durationSeconds;
  }
  return merged.filter((entry) => entry.endSeconds - entry.startSeconds > 0.2);
}

export function suppressVocalsInDrops(
  regions: VocalRegion[],
  dropRanges: TimeRange[],
  bars: BarFeatures[],
): VocalRegion[] {
  const loudRef = percentile(
    bars.map((bar) => bar.rmsDb),
    0.95,
  );
  const lowRef = percentile(
    bars.map((bar) => bar.low),
    0.9,
  );

  return regions.filter((region) => {
    const mid = (region.startSeconds + region.endSeconds) / 2;
    if (
      dropRanges.some(
        (drop) => mid >= drop.startSeconds && mid < drop.endSeconds,
      )
    ) {
      return false;
    }
    const bar = inputBarAt(bars, mid);
    if (bar && isDropLikeBar(bar, loudRef, lowRef)) {
      return false;
    }
    return true;
  });
}

function inputBarAt(bars: BarFeatures[], timeSeconds: number): BarFeatures | null {
  const index = barIndexAt(bars, timeSeconds);
  return bars[index] ?? null;
}