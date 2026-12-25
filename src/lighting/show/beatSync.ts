import type { AudioAnalysis, SongSection } from "@/audio/types";
import { clamp01 } from "@/core/math";
import type { ShowEnergyCurve, ShowSectionFeel } from "@/lighting/show/types";

export interface ShowPhrase {
  startSeconds: number;
  endSeconds: number;
  index: number;
}

export function beatTimesFromAnalysis(analysis: AudioAnalysis): number[] {
  if (analysis.beats.length > 0) {
    return analysis.beats
      .map((beat) => beat.timeSeconds)
      .filter((time) => Number.isFinite(time) && time >= 0)
      .sort((a, b) => a - b);
  }

  const interval =
    analysis.beatGrid.intervalSeconds > 0
      ? analysis.beatGrid.intervalSeconds
      : 0.5;
  const origin = Math.max(0, analysis.beatGrid.originSeconds);
  const times: number[] = [];
  for (let time = origin; time < analysis.durationSeconds; time += interval) {
    times.push(time);
  }
  return times;
}

export function lastBeatIndex(
  beatTimes: readonly number[],
  timeSeconds: number,
): number {
  let low = 0;
  let high = beatTimes.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const beat = beatTimes[mid] ?? 0;
    if (beat <= timeSeconds) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return found;
}

export function nearestBeatTime(
  beatTimes: readonly number[],
  timeSeconds: number,
  startSeconds: number,
  endSeconds: number,
): number {
  if (beatTimes.length === 0) {
    return timeSeconds;
  }
  const index = lastBeatIndex(beatTimes, timeSeconds);
  const previous = index >= 0 ? (beatTimes[index] ?? timeSeconds) : null;
  const next =
    index + 1 < beatTimes.length ? (beatTimes[index + 1] ?? null) : null;
  const candidates = [previous, next].filter(
    (beat): beat is number =>
      beat !== null && beat >= startSeconds - 0.02 && beat <= endSeconds + 0.02,
  );
  if (candidates.length === 0) {
    return timeSeconds;
  }
  return candidates.reduce((best, beat) =>
    Math.abs(beat - timeSeconds) < Math.abs(best - timeSeconds) ? beat : best,
  );
}

export function beatIntervalSeconds(
  beatTimes: readonly number[],
  index: number,
  bpm: number,
): number {
  const current = beatTimes[index];
  const next = beatTimes[index + 1];
  if (current !== undefined && next !== undefined && next > current) {
    return next - current;
  }
  return bpm > 0 ? 60 / bpm : 0.5;
}

export function beatEnvelope(
  beatTimes: readonly number[],
  timeSeconds: number,
  bpm: number,
  decay = 7.5,
): number {
  const index = lastBeatIndex(beatTimes, timeSeconds);
  if (index < 0) {
    return 0;
  }
  const beatTime = beatTimes[index] ?? 0;
  const interval = Math.max(0.12, beatIntervalSeconds(beatTimes, index, bpm));
  const since = Math.max(0, timeSeconds - beatTime);
  return Math.exp(-since * (decay / interval));
}

export function sampleShowCurve(
  curve: ShowEnergyCurve | undefined,
  timeSeconds: number,
): number {
  if (!curve || curve.values.length === 0 || curve.hopSeconds <= 0) {
    return 0.5;
  }
  const position = timeSeconds / curve.hopSeconds;
  const index = Math.max(
    0,
    Math.min(curve.values.length - 1, Math.floor(position)),
  );
  const next = Math.min(curve.values.length - 1, index + 1);
  const mix = clamp01(position - index);
  const a = curve.values[index] ?? 0;
  const b = curve.values[next] ?? a;
  return clamp01(a + (b - a) * mix);
}

export function averageShowCurve(
  curve: ShowEnergyCurve,
  startSeconds: number,
  endSeconds: number,
): number {
  if (curve.values.length === 0 || curve.hopSeconds <= 0) {
    return 0.5;
  }
  const start = Math.max(0, Math.floor(startSeconds / curve.hopSeconds));
  const end = Math.min(
    curve.values.length,
    Math.ceil(endSeconds / curve.hopSeconds),
  );
  if (end <= start) {
    return sampleShowCurve(curve, startSeconds);
  }
  let sum = 0;
  for (let index = start; index < end; index += 1) {
    sum += curve.values[index] ?? 0;
  }
  return clamp01(sum / (end - start));
}

export function cyclesPerSecond(bpm: number, beatsPerCycle: number): number {
  const safeBpm = bpm > 0 ? bpm : 120;
  return safeBpm / 60 / Math.max(0.25, beatsPerCycle);
}

export function phraseBeatCount(kind: SongSection["kind"]): number {
  switch (kind) {
    case "drop":
    case "fake-drop":
    case "build-up":
      return 8;
    case "verse":
    case "unknown":
      return 16;
    default:
      return 16;
  }
}

export function lookBeatCount(kind: SongSection["kind"]): number {
  switch (kind) {
    case "intro":
    case "outro":
    case "build-up":
      return 32;
    case "drop":
    case "verse":
    case "break":
    case "melodic":
    case "unknown":
      return 16;
    default:
      return 16;
  }
}

export function sectionFeelForKind(
  kind: SongSection["kind"],
): Omit<ShowSectionFeel, "startSeconds" | "endSeconds"> {
  switch (kind) {
    case "intro":
      return { kind, pulseAmount: 0.32, energyFollow: 0.42 };
    case "outro":
      return { kind, pulseAmount: 0.28, energyFollow: 0.5 };
    case "break":
    case "melodic":
      return { kind, pulseAmount: 0.38, energyFollow: 0.48 };
    case "groove":
      return { kind, pulseAmount: 0.62, energyFollow: 0.55 };
    case "verse":
    case "unknown":
      return { kind, pulseAmount: 0.55, energyFollow: 0.52 };
    case "build-up":
      return { kind, pulseAmount: 0.72, energyFollow: 0.7 };
    case "fake-drop":
      return { kind, pulseAmount: 0.8, energyFollow: 0.35 };
    case "drop":
      return { kind, pulseAmount: 0.86, energyFollow: 0.62 };
  }
}

export function phrasesForSection(
  section: SongSection,
  beatTimes: readonly number[],
  phraseBeats: number,
): ShowPhrase[] {
  const beats = beatTimes.filter(
    (time) =>
      time >= section.startSeconds - 0.001 && time < section.endSeconds - 0.001,
  );
  if (beats.length < 2) {
    return [
      {
        startSeconds: section.startSeconds,
        endSeconds: section.endSeconds,
        index: 0,
      },
    ];
  }

  const phrases: ShowPhrase[] = [];
  for (let beatIndex = 0; beatIndex < beats.length; beatIndex += phraseBeats) {
    const startBeat = beats[beatIndex] ?? section.startSeconds;
    const endBeat = beats[beatIndex + phraseBeats] ?? section.endSeconds;
    const startSeconds =
      phrases.length === 0 ? section.startSeconds : startBeat;
    const endSeconds =
      beatIndex + phraseBeats >= beats.length ? section.endSeconds : endBeat;
    if (endSeconds - startSeconds > 0.04) {
      phrases.push({
        startSeconds,
        endSeconds,
        index: phrases.length,
      });
    }
  }

  if (phrases.length === 0) {
    return [
      {
        startSeconds: section.startSeconds,
        endSeconds: section.endSeconds,
        index: 0,
      },
    ];
  }

  return phrases;
}

export function sectionFeelAt(
  feels: readonly ShowSectionFeel[] | undefined,
  timeSeconds: number,
): ShowSectionFeel | null {
  if (!feels || feels.length === 0) {
    return null;
  }
  return (
    feels.find(
      (feel) =>
        timeSeconds >= feel.startSeconds && timeSeconds < feel.endSeconds,
    ) ??
    feels.at(-1) ??
    null
  );
}
