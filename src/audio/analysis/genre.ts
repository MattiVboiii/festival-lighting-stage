import type { BarFeatures, TimeRange } from "@/audio/analysis/bars";
import type { MusicGenre, SoundEvent, VocalRegion } from "@/audio/types";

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

function snareBackbeatStrength(
  soundEvents: SoundEvent[],
  beatTimes: number[],
  beatPeriod: number,
): number {
  if (beatTimes.length < 16) {
    return 0;
  }
  const snares = soundEvents.filter((event) => event.soundClass === "snare");
  if (snares.length < 8) {
    return 0;
  }
  let aligned = 0;
  for (const snare of snares) {
    let bestBeat = -1;
    let bestDistance = Infinity;
    for (let index = 0; index < beatTimes.length; index += 1) {
      const distance = Math.abs((beatTimes[index] ?? 0) - snare.timeSeconds);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestBeat = index;
      }
    }
    if (bestBeat < 0 || bestDistance > beatPeriod * 0.14) {
      continue;
    }
    const beatPhase = bestBeat % 4;
    if (beatPhase === 1 || beatPhase === 3) {
      aligned += snare.confidence;
    }
  }
  return Math.min(1, aligned / Math.max(6, snares.length * 0.35));
}

function kickDensityPerBar(bars: BarFeatures[]): number {
  if (bars.length === 0) {
    return 0;
  }
  const mid = bars.slice(
    Math.floor(bars.length * 0.25),
    Math.floor(bars.length * 0.75),
  );
  const onset = mid.reduce((sum, bar) => sum + bar.onset, 0) / Math.max(1, mid.length);
  const low = mid.reduce((sum, bar) => sum + bar.low, 0) / Math.max(1, mid.length);
  return onset * 0.45 + low * 0.55;
}

function edmBuildupSignature(bars: BarFeatures[], dropRanges: TimeRange[]): number {
  if (dropRanges.length === 0) {
    return 0;
  }
  let score = 0;
  for (const drop of dropRanges) {
    const prelude = bars.filter(
      (bar) =>
        bar.startSeconds >= drop.startSeconds - 48 &&
        bar.startSeconds < drop.startSeconds,
    );
    if (prelude.length < 4) {
      continue;
    }
    const slope = prelude.reduce((sum, bar) => sum + bar.slope, 0) / prelude.length;
    const highs = prelude.reduce((sum, bar) => sum + bar.high, 0) / prelude.length;
    if (slope > 0.02 && highs > 0.24) {
      score += 1;
    }
  }
  return score / dropRanges.length;
}

function flatRmsTechnoSignature(bars: BarFeatures[]): number {
  const body = bars.filter(
    (bar) => bar.startSeconds > 12 && bar.startSeconds < (bars.at(-1)?.endSeconds ?? 0) - 12,
  );
  if (body.length < 8) {
    return 0;
  }
  const rmsValues = body.map((bar) => bar.rmsDb);
  const spread = (percentile(rmsValues, 0.9) - percentile(rmsValues, 0.1)) / 12;
  const highRise =
    (body.at(-1)?.high ?? 0) - (body[0]?.high ?? 0);
  const flat = spread < 1.35 ? 1 : Math.max(0, 1.2 - spread);
  const rise = highRise > 0.06 ? 0.35 : 0;
  return Math.min(1, flat * 0.7 + rise);
}

export function detectMusicGenre(input: {
  bpm: number;
  bars: BarFeatures[];
  soundEvents: SoundEvent[];
  beatTimes: number[];
  beatPeriodSeconds: number;
  dropRanges: TimeRange[];
  buildupRanges: TimeRange[];
  vocalRegions: VocalRegion[];
}): MusicGenre {
  const bpm = input.bpm > 0 ? input.bpm : 128;
  const backbeat = snareBackbeatStrength(
    input.soundEvents,
    input.beatTimes,
    input.beatPeriodSeconds,
  );
  const kickDensity = kickDensityPerBar(input.bars);
  const edmCue = edmBuildupSignature(input.bars, input.dropRanges);
  const technoFlat = flatRmsTechnoSignature(input.bars);
  const dropCount = input.dropRanges.length;
  const subHeavy = percentile(
    input.bars.map((bar) => bar.low),
    0.75,
  );

  if (bpm >= 64 && bpm <= 108 && backbeat >= 0.32) {
    return "hiphop";
  }
  if (
    bpm >= 64 &&
    bpm <= 118 &&
    backbeat >= 0.28 &&
    dropCount === 0 &&
    subHeavy > 0.28
  ) {
    return "hiphop";
  }
  if (
    bpm >= 120 &&
    bpm <= 150 &&
    backbeat >= 0.34 &&
    subHeavy > 0.34 &&
    edmCue < 0.35 &&
    kickDensity < 0.38
  ) {
    return "hiphop";
  }
  if (
    bpm >= 118 &&
    bpm <= 136 &&
    subHeavy > 0.38 &&
    dropCount >= 2 &&
    edmCue < 0.38 &&
    kickDensity < 0.4 &&
    backbeat < 0.38
  ) {
    return "hiphop";
  }

  if (bpm >= 157 && bpm <= 178 && edmCue < 0.55) {
    return "techno";
  }
  if (
    bpm >= 138 &&
    bpm <= 155 &&
    kickDensity > 0.42 &&
    edmCue < 0.55 &&
    !(dropCount >= 3 && subHeavy > 0.33 && backbeat < 0.32)
  ) {
    return "hardstyle";
  }
  if (
    bpm >= 140 &&
    bpm <= 155 &&
    dropCount >= 1 &&
    kickDensity > 0.38 &&
    !(dropCount >= 3 && subHeavy > 0.33 && backbeat < 0.32)
  ) {
    return "hardstyle";
  }
  if (
    bpm >= 130 &&
    bpm <= 150 &&
    dropCount >= 3 &&
    subHeavy > 0.33 &&
    edmCue < 0.42 &&
    backbeat < 0.32 &&
    kickDensity < 0.45
  ) {
    return "hiphop";
  }

  if (
    dropCount >= 1 &&
    edmCue >= 0.25 &&
    bpm >= 118 &&
    bpm <= 140 &&
    kickDensity < 0.46
  ) {
    return "edm";
  }

  const lowContrast =
    percentile(
      input.bars.map((bar) => bar.low),
      0.9,
    ) -
    percentile(
      input.bars.map((bar) => bar.low),
      0.25,
    );
  if (
    dropCount >= 2 &&
    lowContrast > 0.38 &&
    bpm >= 118 &&
    bpm <= 132
  ) {
    return "edm";
  }

  if (
    technoFlat >= 0.5 &&
    bpm >= 118 &&
    bpm <= 132 &&
    edmCue < 0.5 &&
    !(subHeavy > 0.38 && dropCount >= 3 && edmCue < 0.4)
  ) {
    return "techno";
  }
  if (
    bpm >= 152 &&
    bpm <= 175 &&
    technoFlat >= 0.4 &&
    edmCue < 0.45 &&
    kickDensity < 0.42
  ) {
    return "techno";
  }

  if (bpm >= 138 && bpm <= 153 && kickDensity > 0.38 && dropCount >= 1) {
    return "hardstyle";
  }
  if (dropCount >= 1 && bpm < 142) {
    return "edm";
  }
  if (bpm >= 156 && kickDensity < 0.4) {
    return "techno";
  }
  return "edm";
}