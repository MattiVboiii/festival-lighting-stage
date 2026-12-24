import type { TimeRange } from "@/audio/analysis/bars";
import { averageCurve } from "@/audio/analysis/features";
import type {
  AudioAnalysis,
  EnergyCurve,
  SongSection,
  SongSectionKind,
  SoundEvent,
  VocalRegion,
} from "@/audio/types";
import { createId } from "@/core/ids";

interface WindowStats {
  startSeconds: number;
  endSeconds: number;
  energy: number;
  low: number;
  flux: number;
  onsetDensity: number;
  vocal: number;
  slope: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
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

interface SongProfile {
  energyLow: number;
  energyMid: number;
  energyHigh: number;
  lowMid: number;
  onsetMid: number;
}

function windowsFromCurves(
  durationSeconds: number,
  rms: EnergyCurve,
  low: EnergyCurve,
  flux: EnergyCurve,
  onsetTimes: number[],
  vocals: VocalRegion[],
): WindowStats[] {
  const windowSeconds = 2;
  const hopSeconds = 1;
  const windows: WindowStats[] = [];

  for (let start = 0; start < durationSeconds; start += hopSeconds) {
    const end = Math.min(durationSeconds, start + windowSeconds);
    const energy = averageCurve(rms, start, end);
    const previous = averageCurve(
      rms,
      Math.max(0, start - windowSeconds),
      start,
    );
    const onsetDensity =
      onsetTimes.filter((time) => time >= start && time < end).length /
      Math.max(0.001, end - start);
    const vocal = vocals.some(
      (region) => region.startSeconds < end && region.endSeconds > start,
    )
      ? 1
      : 0;
    windows.push({
      startSeconds: start,
      endSeconds: end,
      energy,
      low: averageCurve(low, start, end),
      flux: averageCurve(flux, start, end),
      onsetDensity,
      vocal,
      slope: energy - previous,
    });
  }

  return windows;
}

function novelty(windows: WindowStats[]): number[] {
  return windows.map((window, index) => {
    const previous = windows[index - 1];
    if (!previous) {
      return 0;
    }
    return (
      Math.abs(window.energy - previous.energy) * 1.4 +
      Math.abs(window.low - previous.low) +
      Math.abs(window.onsetDensity - previous.onsetDensity) * 0.08 +
      Math.abs(window.slope) * 0.6
    );
  });
}

function boundariesFromNovelty(
  windows: WindowStats[],
  durationSeconds: number,
): number[] {
  const scores = novelty(windows);
  const threshold =
    scores.reduce((sum, value) => sum + value, 0) / Math.max(1, scores.length) +
    0.08;
  const boundaries = [0];

  for (let index = 2; index < windows.length - 2; index += 1) {
    const score = scores[index] ?? 0;
    if (score < threshold) {
      continue;
    }
    if (score < (scores[index - 1] ?? 0) || score < (scores[index + 1] ?? 0)) {
      continue;
    }
    const time = windows[index]?.startSeconds ?? 0;
    const previous = boundaries.at(-1) ?? 0;
    if (time - previous >= 6) {
      boundaries.push(time);
    }
  }

  if ((boundaries.at(-1) ?? 0) < durationSeconds - 0.05) {
    boundaries.push(durationSeconds);
  } else {
    boundaries[boundaries.length - 1] = durationSeconds;
  }

  return boundaries;
}

function songProfile(stats: WindowStats[]): SongProfile {
  return {
    energyLow: percentile(
      stats.map((window) => window.energy),
      0.3,
    ),
    energyMid: percentile(
      stats.map((window) => window.energy),
      0.5,
    ),
    energyHigh: percentile(
      stats.map((window) => window.energy),
      0.68,
    ),
    lowMid: percentile(
      stats.map((window) => window.low),
      0.5,
    ),
    onsetMid: percentile(
      stats.map((window) => window.onsetDensity),
      0.5,
    ),
  };
}

function labelSection(
  startSeconds: number,
  endSeconds: number,
  durationSeconds: number,
  stats: WindowStats[],
  nextEnergy: number,
  previousKind: SongSectionKind | null,
  profile: SongProfile,
): { kind: SongSectionKind; confidence: number } {
  const slice = stats.filter(
    (window) =>
      window.startSeconds >= startSeconds && window.startSeconds < endSeconds,
  );
  const energy =
    slice.reduce((sum, window) => sum + window.energy, 0) /
    Math.max(1, slice.length);
  const low =
    slice.reduce((sum, window) => sum + window.low, 0) /
    Math.max(1, slice.length);
  const slope =
    slice.reduce((sum, window) => sum + window.slope, 0) /
    Math.max(1, slice.length);
  const vocal =
    slice.reduce((sum, window) => sum + window.vocal, 0) /
    Math.max(1, slice.length);
  const onset =
    slice.reduce((sum, window) => sum + window.onsetDensity, 0) /
    Math.max(1, slice.length);
  const relativeStart = startSeconds / Math.max(durationSeconds, 0.001);
  const relativeEnd = endSeconds / Math.max(durationSeconds, 0.001);
  const highEnergy =
    energy >= profile.energyHigh || energy >= profile.energyMid + 0.06;
  const driving =
    onset >= Math.max(1.15, profile.onsetMid * 0.85) || low >= profile.lowMid;
  const quieterThanBody = energy <= profile.energyMid;

  if (
    startSeconds <= 0.05 &&
    relativeEnd <= 0.36 &&
    quieterThanBody &&
    slope < 0.14 &&
    !highEnergy
  ) {
    return {
      kind: "intro",
      confidence: clamp01(0.46 + (profile.energyMid - energy) * 0.5),
    };
  }
  if (
    relativeStart >= 0.7 &&
    relativeEnd > 0.84 &&
    quieterThanBody &&
    slope <= 0.05 &&
    energy < profile.energyHigh
  ) {
    return {
      kind: "outro",
      confidence: clamp01(0.44 + Math.max(0, -slope) * 0.5),
    };
  }
  if (
    slope > 0.05 &&
    nextEnergy > energy + 0.04 &&
    energy < profile.energyHigh
  ) {
    return { kind: "build-up", confidence: clamp01(0.42 + slope) };
  }
  if (
    previousKind === "build-up" &&
    highEnergy &&
    nextEnergy < energy - 0.12 &&
    endSeconds - startSeconds < 10
  ) {
    return { kind: "fake-drop", confidence: 0.46 };
  }
  if (highEnergy && driving) {
    return {
      kind: "drop",
      confidence: clamp01(
        0.5 + (energy - profile.energyMid) + Math.max(0, onset - 1.2) * 0.08,
      ),
    };
  }
  if (
    energy <= profile.energyLow + 0.04 &&
    (previousKind === "drop" ||
      previousKind === "fake-drop" ||
      previousKind === "build-up")
  ) {
    return {
      kind: "break",
      confidence: clamp01(0.44 + (profile.energyMid - energy)),
    };
  }
  if (vocal > 0.35 && energy < profile.energyHigh) {
    return { kind: "verse", confidence: clamp01(0.4 + vocal * 0.3) };
  }
  if (
    energy >= profile.energyLow &&
    energy <= profile.energyHigh &&
    low < profile.lowMid + 0.08
  ) {
    return { kind: "melodic", confidence: 0.42 };
  }
  if (vocal > 0.2) {
    return { kind: "verse", confidence: 0.36 };
  }
  if (highEnergy) {
    return { kind: "drop", confidence: 0.4 };
  }
  return { kind: "unknown", confidence: 0.28 };
}

function mergeAdjacentSections(sections: SongSection[]): SongSection[] {
  const merged: SongSection[] = [];
  for (const section of sections) {
    const previous = merged.at(-1);
    if (previous && previous.kind === section.kind) {
      previous.endSeconds = section.endSeconds;
      previous.confidence = Math.max(previous.confidence, section.confidence);
      continue;
    }
    merged.push({ ...section });
  }
  return merged;
}

function sectionFromRange(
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

function rangeContains(range: TimeRange, timeSeconds: number): boolean {
  return timeSeconds >= range.startSeconds && timeSeconds < range.endSeconds;
}

function detectFormSections(input: {
  durationSeconds: number;
  rmsEnergy: EnergyCurve;
  vocalRegions: VocalRegion[];
  dropRanges: TimeRange[];
  buildupRanges: TimeRange[];
  silenceStart: number | null;
}): SongSection[] | null {
  if (input.dropRanges.length === 0) {
    return null;
  }

  const cuts = new Set<number>([0, input.durationSeconds]);
  for (const range of [...input.dropRanges, ...input.buildupRanges]) {
    cuts.add(Math.max(0, Math.min(input.durationSeconds, range.startSeconds)));
    cuts.add(Math.max(0, Math.min(input.durationSeconds, range.endSeconds)));
  }
  if (input.silenceStart !== null) {
    cuts.add(Math.max(0, Math.min(input.durationSeconds, input.silenceStart)));
  }

  const firstDrop = input.dropRanges[0];
  const lastDrop = input.dropRanges.at(-1);
  if (firstDrop && firstDrop.startSeconds > 6) {
    const introEnd =
      input.buildupRanges[0]?.startSeconds ?? firstDrop.startSeconds;
    if (introEnd > 4) {
      cuts.add(introEnd);
    }
  }
  if (lastDrop && input.durationSeconds - lastDrop.endSeconds > 4) {
    cuts.add(lastDrop.endSeconds);
  }

  const orderedCuts = [...cuts].sort((a, b) => a - b);
  for (let index = 0; index < orderedCuts.length - 1; index += 1) {
    const startSeconds = orderedCuts[index] ?? 0;
    const endSeconds = orderedCuts[index + 1] ?? input.durationSeconds;
    if (endSeconds - startSeconds < 8) {
      continue;
    }
    const mid = (startSeconds + endSeconds) / 2;
    if (
      input.dropRanges.some((range) => rangeContains(range, mid)) ||
      input.buildupRanges.some((range) => rangeContains(range, mid))
    ) {
      continue;
    }
    if (firstDrop && endSeconds <= firstDrop.startSeconds + 0.05) {
      continue;
    }
    for (let time = startSeconds + 4; time < endSeconds - 3; time += 2) {
      const previous = averageCurve(input.rmsEnergy, time - 3, time);
      const next = averageCurve(input.rmsEnergy, time, time + 3);
      if (Math.abs(next - previous) >= 0.1) {
        cuts.add(time);
      }
    }
  }

  const boundaries = [...cuts]
    .sort((a, b) => a - b)
    .filter((time, index, all) => {
      const previous = all[index - 1];
      return previous === undefined || time - previous >= 0.25;
    });
  if ((boundaries.at(-1) ?? 0) < input.durationSeconds) {
    boundaries.push(input.durationSeconds);
  }

  const dropEnergy =
    input.dropRanges.reduce(
      (sum, range) =>
        sum +
        averageCurve(input.rmsEnergy, range.startSeconds, range.endSeconds),
      0,
    ) / input.dropRanges.length;
  const sections: SongSection[] = [];

  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const startSeconds = boundaries[index] ?? 0;
    const endSeconds = boundaries[index + 1] ?? input.durationSeconds;
    const mid = (startSeconds + endSeconds) / 2;
    const energy = averageCurve(input.rmsEnergy, startSeconds, endSeconds);
    const vocal = input.vocalRegions.some(
      (region) =>
        region.startSeconds < endSeconds && region.endSeconds > startSeconds,
    );
    const inDrop = input.dropRanges.some((range) => rangeContains(range, mid));
    const inBuildup = input.buildupRanges.some((range) =>
      rangeContains(range, mid),
    );

    if (inDrop) {
      sections.push(sectionFromRange("drop", startSeconds, endSeconds, 0.86));
      continue;
    }
    if (inBuildup) {
      sections.push(
        sectionFromRange("build-up", startSeconds, endSeconds, 0.74),
      );
      continue;
    }
    if (
      input.silenceStart !== null &&
      startSeconds >= input.silenceStart - 0.05
    ) {
      sections.push(sectionFromRange("outro", startSeconds, endSeconds, 0.7));
      continue;
    }
    if (
      startSeconds <= 0.05 &&
      firstDrop &&
      endSeconds <= firstDrop.startSeconds + 0.05
    ) {
      sections.push(sectionFromRange("intro", startSeconds, endSeconds, 0.68));
      continue;
    }
    if (lastDrop && startSeconds >= lastDrop.endSeconds - 0.05) {
      sections.push(sectionFromRange("outro", startSeconds, endSeconds, 0.66));
      continue;
    }
    if (energy <= dropEnergy * 0.62) {
      sections.push(
        sectionFromRange(
          vocal ? "verse" : "break",
          startSeconds,
          endSeconds,
          0.6,
        ),
      );
      continue;
    }
    sections.push(
      sectionFromRange(
        vocal ? "verse" : "melodic",
        startSeconds,
        endSeconds,
        0.55,
      ),
    );
  }

  return mergeAdjacentSections(sections);
}

function detectNoveltySections(input: {
  durationSeconds: number;
  rmsEnergy: EnergyCurve;
  lowFrequencyEnergy: EnergyCurve;
  spectralFlux: EnergyCurve;
  onsetTimes: number[];
  vocalRegions: VocalRegion[];
}): SongSection[] {
  const stats = windowsFromCurves(
    input.durationSeconds,
    input.rmsEnergy,
    input.lowFrequencyEnergy,
    input.spectralFlux,
    input.onsetTimes,
    input.vocalRegions,
  );
  const boundaries = boundariesFromNovelty(stats, input.durationSeconds);
  const profile = songProfile(stats);
  const sections: SongSection[] = [];
  let previousKind: SongSectionKind | null = null;

  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const startSeconds = boundaries[index] ?? 0;
    const endSeconds = boundaries[index + 1] ?? input.durationSeconds;
    const nextEnd = boundaries[index + 2] ?? input.durationSeconds;
    const nextEnergy = averageCurve(input.rmsEnergy, endSeconds, nextEnd);
    const labeled = labelSection(
      startSeconds,
      endSeconds,
      input.durationSeconds,
      stats,
      nextEnergy,
      previousKind,
      profile,
    );
    sections.push({
      id: createId("sec"),
      kind: labeled.kind,
      startSeconds,
      endSeconds,
      confidence: labeled.confidence,
      labelSource: "detected",
    });
    previousKind = labeled.kind;
  }

  if (sections.length === 0) {
    sections.push({
      id: createId("sec"),
      kind: "unknown",
      startSeconds: 0,
      endSeconds: input.durationSeconds,
      confidence: 0.2,
      labelSource: "detected",
    });
  }

  return mergeAdjacentSections(sections);
}

export function detectSongSections(input: {
  durationSeconds: number;
  rmsEnergy: EnergyCurve;
  lowFrequencyEnergy: EnergyCurve;
  spectralFlux: EnergyCurve;
  onsetTimes: number[];
  vocalRegions: VocalRegion[];
  soundEvents: SoundEvent[];
  dropRanges?: TimeRange[];
  buildupRanges?: TimeRange[];
  silenceStart?: number | null;
}): SongSection[] {
  const formSections = detectFormSections({
    durationSeconds: input.durationSeconds,
    rmsEnergy: input.rmsEnergy,
    vocalRegions: input.vocalRegions,
    dropRanges: input.dropRanges ?? [],
    buildupRanges: input.buildupRanges ?? [],
    silenceStart: input.silenceStart ?? null,
  });
  if (formSections && formSections.length > 0) {
    return formSections;
  }
  return detectNoveltySections(input);
}

export function replaceSectionBoundary(
  sections: SongSection[],
  sectionId: string,
  edge: "start" | "end",
  timeSeconds: number,
  durationSeconds: number,
): SongSection[] {
  const ordered = [...sections].sort((a, b) => a.startSeconds - b.startSeconds);
  const index = ordered.findIndex((section) => section.id === sectionId);
  if (index < 0) {
    return sections;
  }

  const current = ordered[index];
  if (!current) {
    return sections;
  }

  const next = ordered.map((section) => ({ ...section }));
  const target = next[index];
  if (!target) {
    return sections;
  }

  if (edge === "start") {
    const min = index === 0 ? 0 : (next[index - 1]?.startSeconds ?? 0) + 0.25;
    const max = target.endSeconds - 0.25;
    const start = Math.max(min, Math.min(max, timeSeconds));
    target.startSeconds = start;
    target.labelSource = "manual";
    const previous = next[index - 1];
    if (previous) {
      previous.endSeconds = start;
      previous.labelSource = "manual";
    }
  } else {
    const min = target.startSeconds + 0.25;
    const max =
      index === next.length - 1
        ? durationSeconds
        : (next[index + 1]?.endSeconds ?? durationSeconds) - 0.25;
    const end = Math.max(min, Math.min(max, timeSeconds));
    target.endSeconds = end;
    target.labelSource = "manual";
    const following = next[index + 1];
    if (following) {
      following.startSeconds = end;
      following.labelSource = "manual";
    } else {
      target.endSeconds = durationSeconds;
    }
  }

  if (next[0]) {
    next[0].startSeconds = 0;
  }
  const last = next.at(-1);
  if (last) {
    last.endSeconds = durationSeconds;
  }

  return next;
}

export function setSectionKind(
  sections: SongSection[],
  sectionId: string,
  kind: SongSectionKind,
): SongSection[] {
  return sections.map((section) =>
    section.id === sectionId
      ? { ...section, kind, labelSource: "manual" }
      : section,
  );
}

export function sectionAtTime(
  sections: SongSection[],
  timeSeconds: number,
): SongSection | null {
  return (
    sections.find(
      (section) =>
        timeSeconds >= section.startSeconds && timeSeconds < section.endSeconds,
    ) ??
    sections.at(-1) ??
    null
  );
}

export function analysisNotes(
  analysis: Pick<AudioAnalysis, "engine">,
): string[] {
  const notes = [
    "Section labels combine energy, low-frequency content, transient density, slope, and vocal activity. They are estimates, not guaranteed musical form.",
    "Kick, snare, hi-hat, bass, synth, riser, and impact events come from heuristic DSP, not a drum classifier model.",
  ];
  if (analysis.engine.vocals === "silero-vad") {
    notes.push(
      "Vocal regions mix the local Silero VAD model with a vocal-band harmonic heuristic for processed singing.",
    );
  } else {
    notes.push(
      "Vocal regions use a spectral heuristic because the local VAD model was unavailable.",
    );
  }
  if (analysis.engine.rhythm === "essentia.js") {
    notes.push(
      "BPM was estimated with Essentia.js RhythmExtractor2013, then beats were snapped to a phase-aligned grid.",
    );
  } else {
    notes.push(
      "Essentia.js was unavailable, so BPM used the local DSP fallback and beats were snapped to a phase-aligned grid.",
    );
  }
  return notes;
}
