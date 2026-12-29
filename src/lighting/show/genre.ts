import type { AudioAnalysis, MusicGenre } from "@/audio/types";
import { rgb, type Rgb } from "@/core/math";

export type ShowGenre = MusicGenre;

export function inferShowGenre(analysis: AudioAnalysis): ShowGenre {
  if (analysis.musicGenre) {
    return analysis.musicGenre;
  }
  const bpm = analysis.bpm > 0 ? analysis.bpm : 128;
  const dropCount = analysis.sections.filter(
    (section) => section.kind === "drop",
  ).length;
  const snares = analysis.soundEvents.filter(
    (event) => event.soundClass === "snare",
  ).length;
  const kicks = analysis.soundEvents.filter(
    (event) => event.soundClass === "kick",
  ).length;
  const backbeatLikely =
    snares > 12 && kicks > 0 && snares / kicks < 0.55 && bpm < 110;

  if (backbeatLikely) {
    return "hiphop";
  }
  if (bpm >= 138 && bpm < 156 && dropCount >= 1) {
    return "hardstyle";
  }
  if (bpm >= 156 || (bpm >= 148 && dropCount >= 2)) {
    return "techno";
  }
  if (bpm >= 142 && bpm < 156) {
    return "hardstyle";
  }
  return "edm";
}

/** One primary, one accent, plus white and amber (no rainbow cycling). */
export interface DisciplinedPalette {
  primary: Rgb;
  accent: Rgb;
  white: Rgb;
  amber: Rgb;
}

const WHITE = rgb(0.96, 0.96, 1);
const AMBER = rgb(1, 0.82, 0.45);

export function disciplinedPaletteForGenre(
  genre: ShowGenre,
  seed: number,
): DisciplinedPalette {
  const variants: Record<ShowGenre, Omit<DisciplinedPalette, "white" | "amber">[]> =
    {
      techno: [
        { primary: rgb(0.55, 0.92, 0.95), accent: rgb(0.92, 0.1, 0.22) },
        { primary: rgb(0.92, 0.92, 0.98), accent: rgb(0.55, 0.2, 0.95) },
        { primary: rgb(0.35, 0.35, 0.42), accent: rgb(0.2, 0.85, 0.95) },
      ],
      hardstyle: [
        { primary: rgb(1, 0.55, 0.05), accent: rgb(1, 0.22, 0.08) },
        { primary: rgb(1, 0.9, 0.2), accent: rgb(0.35, 0.12, 0.95) },
      ],
      edm: [
        { primary: rgb(0.2, 0.62, 1), accent: rgb(1, 0.28, 0.55) },
        { primary: rgb(1, 0.22, 0.45), accent: rgb(0.25, 0.9, 0.75) },
        { primary: rgb(0.35, 0.55, 1), accent: rgb(1, 0.72, 0.12) },
      ],
      hiphop: [
        { primary: rgb(0.85, 0.42, 0.18), accent: rgb(0.95, 0.15, 0.35) },
        { primary: rgb(0.45, 0.28, 0.55), accent: rgb(1, 0.55, 0.05) },
      ],
    };
  const options = variants[genre];
  const pick = options[Math.abs(seed) % options.length] ?? options[0]!;
  return { ...pick, white: WHITE, amber: AMBER };
}

/** Legacy four-slot palette for callers that expect Rgb[]. */
export function paletteForGenre(genre: ShowGenre, seed: number): Rgb[] {
  const { primary, accent, white, amber } = disciplinedPaletteForGenre(
    genre,
    seed,
  );
  return [primary, accent, white, amber];
}