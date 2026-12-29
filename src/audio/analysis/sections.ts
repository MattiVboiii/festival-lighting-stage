import {
  barNoveltyPeaks,
  type BarFeatures,
  type TimeRange,
} from "@/audio/analysis/bars";
import { averageCurve } from "@/audio/analysis/features";
import type {
  AudioAnalysis,
  EnergyCurve,
  SongSection,
  SongSectionKind,
  SoundEvent,
  VocalRegion,
} from "@/audio/types";
import { assembleHiphopSections } from "@/audio/analysis/hiphopStructure";
import { assembleSongSections } from "@/audio/analysis/structure";
import type { MusicGenre } from "@/audio/types";
import { createId } from "@/core/ids";

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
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

function averageBars(
  bars: BarFeatures[],
  startSeconds: number,
  endSeconds: number,
  pick: (bar: BarFeatures) => number,
): number {
  const slice = bars.filter(
    (bar) =>
      bar.startSeconds >= startSeconds - 0.01 && bar.startSeconds < endSeconds,
  );
  if (slice.length === 0) {
    return 0;
  }
  return slice.reduce((sum, bar) => sum + pick(bar), 0) / slice.length;
}

function labelBodySection(input: {
  startSeconds: number;
  endSeconds: number;
  bars: BarFeatures[];
  vocalRegions: VocalRegion[];
  dropEnergy: number;
  previousKind: SongSectionKind | null;
}): { kind: SongSectionKind; confidence: number } {
  const energy = averageBars(
    input.bars,
    input.startSeconds,
    input.endSeconds,
    (bar) => bar.rms,
  );
  const vocal = averageBars(
    input.bars,
    input.startSeconds,
    input.endSeconds,
    (bar) => bar.vocal,
  );
  const slope = averageBars(
    input.bars,
    input.startSeconds,
    input.endSeconds,
    (bar) => bar.slope,
  );
  const high = averageBars(
    input.bars,
    input.startSeconds,
    input.endSeconds,
    (bar) => bar.high,
  );
  const hasVocals =
    vocal > 0.22 ||
    input.vocalRegions.some(
      (region) =>
        region.startSeconds < input.endSeconds &&
        region.endSeconds > input.startSeconds &&
        region.endSeconds - region.startSeconds >= 0.6,
    );

  if (slope > 0.035 && high > 0.28 && energy < input.dropEnergy * 0.96) {
    return { kind: "build-up", confidence: clamp01(0.5 + slope) };
  }
  if (
    energy <= input.dropEnergy * 0.62 &&
    (input.previousKind === "drop" ||
      input.previousKind === "fake-drop" ||
      input.previousKind === "build-up")
  ) {
    return {
      kind: hasVocals ? "verse" : "break",
      confidence: clamp01(0.5 + (input.dropEnergy - energy)),
    };
  }
  if (hasVocals) {
    return { kind: "verse", confidence: clamp01(0.48 + vocal * 0.4) };
  }
  if (energy >= input.dropEnergy * 0.82) {
    return { kind: "drop", confidence: 0.58 };
  }
  return { kind: "melodic", confidence: 0.5 };
}

function snapToBars(
  timeSeconds: number,
  bars: BarFeatures[],
  durationSeconds: number,
): number {
  if (timeSeconds <= 0.05) {
    return 0;
  }
  if (timeSeconds >= durationSeconds - 0.05) {
    return durationSeconds;
  }
  let best = timeSeconds;
  let bestDistance = Infinity;
  for (const bar of bars) {
    const distance = Math.abs(bar.startSeconds - timeSeconds);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = bar.startSeconds;
    }
  }
  return bestDistance <= 1.2 ? best : timeSeconds;
}

function uniqueSorted(values: number[], durationSeconds: number): number[] {
  const ordered = [...values]
    .map((value) => Math.max(0, Math.min(durationSeconds, value)))
    .sort((a, b) => a - b);
  const unique: number[] = [];
  for (const value of ordered) {
    const previous = unique.at(-1);
    if (previous === undefined || value - previous >= 0.35) {
      unique.push(value);
    }
  }
  if ((unique[0] ?? 0) > 0) {
    unique.unshift(0);
  }
  if ((unique.at(-1) ?? 0) < durationSeconds) {
    unique.push(durationSeconds);
  } else {
    unique[unique.length - 1] = durationSeconds;
  }
  return unique;
}

function enforceIntroOutro(
  sections: SongSection[],
  durationSeconds: number,
  bars: BarFeatures[],
): SongSection[] {
  if (sections.length === 0) {
    const split = Math.min(
      durationSeconds * 0.18,
      Math.max(3, durationSeconds * 0.12),
    );
    return [
      sectionFromRange("intro", 0, split, 0.4),
      sectionFromRange("outro", split, durationSeconds, 0.4),
    ].filter((section) => section.endSeconds - section.startSeconds > 0.2);
  }

  const next = sections.map((section) => ({ ...section }));
  const barSeconds = Math.max(
    1.6,
    (bars[1]?.startSeconds ?? 2) - (bars[0]?.startSeconds ?? 0) || 2,
  );
  const minEdge = Math.min(
    durationSeconds * 0.22,
    Math.max(3.2, barSeconds * 2),
  );

  if (next.length === 1 && next[0]) {
    const introEnd = Math.min(
      durationSeconds * 0.28,
      Math.max(minEdge, durationSeconds * 0.16),
    );
    const outroStart = Math.max(introEnd + 0.8, durationSeconds - minEdge);
    const bodyKind =
      next[0].kind === "intro" ||
      next[0].kind === "outro" ||
      next[0].kind === "unknown"
        ? "melodic"
        : next[0].kind;
    return mergeAdjacentSections(
      [
        sectionFromRange("intro", 0, introEnd, 0.5),
        sectionFromRange(bodyKind, introEnd, outroStart, next[0].confidence),
        sectionFromRange("outro", outroStart, durationSeconds, 0.5),
      ].filter((section) => section.endSeconds - section.startSeconds > 0.2),
    );
  }

  const first = next[0];
  if (
    first &&
    first.kind === "intro" &&
    first.endSeconds < minEdge &&
    next[1]
  ) {
    const following = next[1];
    if (
      following.kind !== "drop" &&
      following.kind !== "intro" &&
      following.endSeconds - first.startSeconds > minEdge
    ) {
      first.endSeconds = Math.min(following.endSeconds - 0.8, minEdge);
      following.startSeconds = first.endSeconds;
    }
  }
  if (first && first.kind !== "intro") {
    if (first.endSeconds - first.startSeconds > minEdge + 2.4) {
      const introEnd = Math.min(
        first.endSeconds - 1.2,
        first.startSeconds + minEdge,
      );
      next.unshift(sectionFromRange("intro", 0, introEnd, 0.62));
      first.startSeconds = introEnd;
    } else {
      first.kind = "intro";
      first.confidence = Math.max(first.confidence, 0.55);
    }
  }

  const last = next.at(-1);
  if (last && last.kind !== "outro") {
    if (last.endSeconds - last.startSeconds > minEdge + 2.4) {
      const outroStart = Math.max(
        last.startSeconds + 1.2,
        last.endSeconds - minEdge,
      );
      last.endSeconds = outroStart;
      next.push(sectionFromRange("outro", outroStart, durationSeconds, 0.62));
    } else {
      last.kind = "outro";
      last.confidence = Math.max(last.confidence, 0.55);
    }
  }

  if (next[0]) {
    next[0].startSeconds = 0;
    next[0].kind = "intro";
  }
  const outro = next.at(-1);
  if (outro) {
    outro.endSeconds = durationSeconds;
    outro.kind = "outro";
  }

  return mergeAdjacentSections(
    next.filter((section) => section.endSeconds - section.startSeconds > 0.2),
  );
}

function detectFormSections(input: {
  durationSeconds: number;
  rmsEnergy: EnergyCurve;
  vocalRegions: VocalRegion[];
  dropRanges: TimeRange[];
  buildupRanges: TimeRange[];
  silenceStart: number | null;
  bars: BarFeatures[];
}): SongSection[] {
  const cuts = new Set<number>([0, input.durationSeconds]);
  for (const range of [...input.dropRanges, ...input.buildupRanges]) {
    cuts.add(snapToBars(range.startSeconds, input.bars, input.durationSeconds));
    cuts.add(snapToBars(range.endSeconds, input.bars, input.durationSeconds));
  }
  if (input.silenceStart !== null) {
    cuts.add(snapToBars(input.silenceStart, input.bars, input.durationSeconds));
  }
  for (const peak of barNoveltyPeaks(input.bars)) {
    cuts.add(peak);
  }

  const firstDrop = input.dropRanges[0];
  const lastDrop = input.dropRanges.at(-1);
  if (firstDrop && firstDrop.startSeconds > 4) {
    const introEnd =
      input.buildupRanges[0]?.startSeconds ?? firstDrop.startSeconds;
    cuts.add(snapToBars(introEnd, input.bars, input.durationSeconds));
  }
  if (lastDrop && input.durationSeconds - lastDrop.endSeconds > 3) {
    cuts.add(
      snapToBars(lastDrop.endSeconds, input.bars, input.durationSeconds),
    );
  }

  const boundaries = uniqueSorted([...cuts], input.durationSeconds);
  const dropEnergy =
    input.dropRanges.length > 0
      ? input.dropRanges.reduce(
          (sum, range) =>
            sum +
            averageCurve(input.rmsEnergy, range.startSeconds, range.endSeconds),
          0,
        ) / input.dropRanges.length
      : averageCurve(input.rmsEnergy, 0, input.durationSeconds);

  const sections: SongSection[] = [];
  let previousKind: SongSectionKind | null = null;
  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const startSeconds = boundaries[index] ?? 0;
    const endSeconds = boundaries[index + 1] ?? input.durationSeconds;
    if (endSeconds - startSeconds < 0.35) {
      continue;
    }
    const mid = (startSeconds + endSeconds) / 2;
    const inDrop = input.dropRanges.some((range) => rangeContains(range, mid));
    const inBuildup = input.buildupRanges.some((range) =>
      rangeContains(range, mid),
    );

    let kind: SongSectionKind = "melodic";
    let confidence = 0.5;
    if (inDrop) {
      kind = "drop";
      confidence = 0.86;
    } else if (inBuildup) {
      kind = "build-up";
      confidence = 0.74;
    } else if (
      input.silenceStart !== null &&
      startSeconds >= input.silenceStart - 0.05
    ) {
      kind = "outro";
      confidence = 0.7;
    } else if (startSeconds <= 0.05) {
      kind = "intro";
      confidence = 0.7;
    } else if (lastDrop && startSeconds >= lastDrop.endSeconds - 0.05) {
      kind = "outro";
      confidence = 0.68;
    } else {
      const labeled = labelBodySection({
        startSeconds,
        endSeconds,
        bars: input.bars,
        vocalRegions: input.vocalRegions,
        dropEnergy,
        previousKind,
      });
      kind = labeled.kind;
      confidence = labeled.confidence;
    }

    sections.push(sectionFromRange(kind, startSeconds, endSeconds, confidence));
    previousKind = kind;
  }

  return enforceIntroOutro(
    mergeAdjacentSections(sections),
    input.durationSeconds,
    input.bars,
  );
}

function injectFakeDropSections(
  sections: SongSection[],
  fakeRanges: TimeRange[],
): SongSection[] {
  if (fakeRanges.length === 0) {
    return sections;
  }
  const cuts = new Set<number>();
  for (const section of sections) {
    cuts.add(section.startSeconds);
    cuts.add(section.endSeconds);
  }
  for (const range of fakeRanges) {
    cuts.add(range.startSeconds);
    cuts.add(range.endSeconds);
  }
  const boundaries = [...cuts].sort((a, b) => a - b);
  const next: SongSection[] = [];
  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const start = boundaries[index] ?? 0;
    const end = boundaries[index + 1] ?? start;
    if (end - start < 0.2) {
      continue;
    }
    const mid = (start + end) / 2;
    const fake = fakeRanges.some(
      (range) => mid >= range.startSeconds && mid < range.endSeconds,
    );
    const original = sections.find(
      (section) => mid >= section.startSeconds && mid < section.endSeconds,
    );
    const kind = fake ? "fake-drop" : (original?.kind ?? "melodic");
    next.push(
      sectionFromRange(kind, start, end, fake ? 0.7 : (original?.confidence ?? 0.5)),
    );
  }
  return mergeAdjacentSections(next);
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
  fakeDropRanges?: TimeRange[];
  silenceStart?: number | null;
  bars?: BarFeatures[];
  musicGenre?: MusicGenre;
}): SongSection[] {
  if (
    input.musicGenre === "hiphop" &&
    (input.bars?.length ?? 0) > 4
  ) {
    const hiphop = assembleHiphopSections({
      durationSeconds: input.durationSeconds,
      bars: input.bars ?? [],
      vocalRegions: input.vocalRegions,
      silenceStart: input.silenceStart ?? null,
    });
    if (hiphop.length > 0) {
      return enforceIntroOutro(
        mergeAdjacentSections(hiphop),
        input.durationSeconds,
        input.bars ?? [],
      );
    }
  }
  if (
    (input.bars?.length ?? 0) > 4 &&
    (input.dropRanges?.length ?? 0) > 0
  ) {
    const assembled = assembleSongSections({
      durationSeconds: input.durationSeconds,
      bars: input.bars ?? [],
      dropRanges: input.dropRanges ?? [],
      buildupRanges: input.buildupRanges ?? [],
      vocalRegions: input.vocalRegions,
      silenceStart: input.silenceStart ?? null,
    });
    if (assembled.length > 0) {
      const merged = enforceIntroOutro(
        mergeAdjacentSections(assembled),
        input.durationSeconds,
        input.bars ?? [],
      );
      return injectFakeDropSections(merged, input.fakeDropRanges ?? []);
    }
  }
  return detectFormSections({
    durationSeconds: input.durationSeconds,
    rmsEnergy: input.rmsEnergy,
    vocalRegions: input.vocalRegions,
    dropRanges: input.dropRanges ?? [],
    buildupRanges: input.buildupRanges ?? [],
    silenceStart: input.silenceStart ?? null,
    bars: input.bars ?? [],
  });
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
    "Sections follow bar-level loudness, crest factor, low-end energy, vocal occupancy, genre-specific form (including hip-hop verse/groove and hardstyle fake-drops), build-ups, and drops. Every song is labeled with an intro and an outro.",
    "Kick, snare, hi-hat, bass, synth, riser, and impact events come from band-limited onset DSP, not a drum classifier model.",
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
  if (analysis.engine.rhythm === "beatnet-onnx") {
    notes.push(
      "BPM and beat/downbeat times come from the local BeatNet ONNX model; bars align to downbeats when present and section boundaries use checkerboard SSM novelty on bar features.",
    );
  } else {
    notes.push(
      "BeatNet ONNX was unavailable, so BPM used kick-aware DSP, beats were locked to a kick-aligned grid, and section boundaries used checkerboard SSM novelty on bar features.",
    );
  }
  return notes;
}
