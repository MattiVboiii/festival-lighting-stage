import type { BarFeatures } from "@/audio/analysis/bars";
import type { SongSection, SongSectionKind, VocalRegion } from "@/audio/types";
import { createId } from "@/core/ids";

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

function vocalOverlap(
  start: number,
  end: number,
  vocalRegions: VocalRegion[],
): number {
  let overlap = 0;
  for (const region of vocalRegions) {
    const startOverlap = Math.max(start, region.startSeconds);
    const endOverlap = Math.min(end, region.endSeconds);
    if (endOverlap > startOverlap) {
      overlap += endOverlap - startOverlap;
    }
  }
  return overlap / Math.max(0.2, end - start);
}

function barEnergy(bar: BarFeatures): number {
  return bar.rms * 0.55 + bar.low * 0.45;
}

/**
 * Verse/hook segmentation without EDM-style drop assembly (hip-hop / trap).
 */
export function assembleHiphopSections(input: {
  durationSeconds: number;
  bars: BarFeatures[];
  vocalRegions: VocalRegion[];
  silenceStart: number | null;
}): SongSection[] {
  const musicEnd = input.silenceStart ?? input.durationSeconds;
  if (input.bars.length < 4) {
    return [];
  }

  const energies = input.bars.map((bar) => barEnergy(bar));
  const peak = Math.max(...energies, 1e-9);
  const introBars = Math.min(
    8,
    Math.max(2, Math.floor(input.bars.length * 0.12)),
  );
  const introEnd = input.bars[introBars]?.startSeconds ?? musicEnd * 0.15;

  const sections: SongSection[] = [
    section("intro", 0, introEnd, 0.62),
  ];

  const bodyBars = input.bars.filter((bar) => bar.startSeconds >= introEnd);
  if (bodyBars.length < 2) {
    sections.push(section("outro", introEnd, input.durationSeconds, 0.5));
    return mergeAdjacent(sections);
  }

  const threshold = peak * 0.72;
  let cursor = introEnd;
  let previousKind: SongSectionKind = "intro";

  for (let index = 0; index < bodyBars.length; index += 1) {
    const bar = bodyBars[index];
    if (!bar) {
      continue;
    }
    const energy = energies[bar.index] ?? 0;
    const highEnergy = energy >= threshold;
    const vocals = vocalOverlap(bar.startSeconds, bar.endSeconds, input.vocalRegions);
    let kind: SongSectionKind = "verse";
    if (highEnergy && (vocals > 0.22 || energy >= peak * 0.88)) {
      kind = "groove";
    } else if (vocals > 0.35 && energy < threshold * 0.92) {
      kind = "verse";
    } else if (energy < peak * 0.42 && previousKind !== "break") {
      kind = "break";
    }

    const nextBar = bodyBars[index + 1];
    const runEnd = nextBar?.startSeconds ?? musicEnd;
    if (runEnd - cursor < 0.35) {
      continue;
    }

    const last = sections.at(-1);
    if (last && last.kind === kind) {
      last.endSeconds = runEnd;
    } else {
      sections.push(section(kind, bar.startSeconds, runEnd, 0.55));
    }
    cursor = runEnd;
    previousKind = kind;
  }

  const outroStart = Math.max(cursor, musicEnd - Math.min(12, musicEnd * 0.12));
  if (input.durationSeconds - outroStart > 0.4) {
    sections.push(section("outro", outroStart, input.durationSeconds, 0.58));
  }

  return mergeAdjacent(sections).filter(
    (entry) => entry.endSeconds - entry.startSeconds > 0.25,
  );
}