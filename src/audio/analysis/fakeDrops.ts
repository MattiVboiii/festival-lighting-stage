import type { BarFeatures, TimeRange } from "@/audio/analysis/bars";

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

/** Hardstyle anti-climax: kick-roll energy then brief dip without a major drop. */
export function detectFakeDropRanges(
  bars: BarFeatures[],
  dropRanges: TimeRange[],
): TimeRange[] {
  if (bars.length < 16) {
    return [];
  }
  const loudRef = percentile(
    bars.map((bar) => bar.rmsDb),
    0.92,
  );
  const fake: TimeRange[] = [];

  for (let index = 8; index < bars.length - 6; index += 1) {
    const window = bars.slice(index - 4, index);
    const kickRoll =
      window.filter((bar) => bar.onset > 2.8 && bar.low > 0.35).length >= 3;
    if (!kickRoll) {
      continue;
    }
    const dipBar = bars[index];
    const riseBar = bars[index + 2];
    if (!dipBar || !riseBar) {
      continue;
    }
    if (dipBar.rmsDb > loudRef - 6) {
      continue;
    }
    if (riseBar.rmsDb < dipBar.rmsDb + 1.5) {
      continue;
    }
    const start = window[0]?.startSeconds ?? dipBar.startSeconds;
    const end = riseBar.endSeconds;
    if (end - start < 0.6 || end - start > 4.5) {
      continue;
    }
    const overlapsDrop = dropRanges.some(
      (drop) =>
        start < drop.endSeconds - 0.2 && end > drop.startSeconds + 0.2,
    );
    if (overlapsDrop) {
      continue;
    }
    fake.push({ startSeconds: start, endSeconds: end });
    index += 4;
  }
  return fake;
}