import type { AudioAnalysis } from "@/audio/types";
import { rgb, type Rgb } from "@/core/math";

export type ShowGenre = "techno" | "hardstyle" | "edm";

export function inferShowGenre(analysis: AudioAnalysis): ShowGenre {
  const bpm = analysis.bpm > 0 ? analysis.bpm : 128;
  const dropCount = analysis.sections.filter(
    (section) => section.kind === "drop",
  ).length;
  if (bpm >= 156 || (bpm >= 148 && dropCount >= 2)) {
    return "techno";
  }
  if (bpm >= 142 && bpm < 156) {
    return "hardstyle";
  }
  return "edm";
}

export function paletteForGenre(genre: ShowGenre, seed: number): Rgb[] {
  const sets: Record<ShowGenre, Rgb[][]> = {
    techno: [
      [
        rgb(0.96, 0.96, 1),
        rgb(0.92, 0.1, 0.22),
        rgb(0.2, 0.85, 0.95),
        rgb(0.55, 0.18, 0.95),
      ],
      [
        rgb(0.55, 0.92, 0.95),
        rgb(0.98, 0.78, 0.18),
        rgb(0.95, 0.95, 1),
        rgb(0.18, 0.42, 0.95),
      ],
      [
        rgb(0.92, 0.92, 0.98),
        rgb(0.55, 0.2, 0.95),
        rgb(0.95, 0.2, 0.45),
        rgb(0.2, 0.9, 0.7),
      ],
    ],
    hardstyle: [
      [
        rgb(1, 0.95, 0.82),
        rgb(1, 0.22, 0.08),
        rgb(1, 0.55, 0.05),
        rgb(0.95, 0.95, 1),
      ],
      [
        rgb(1, 0.55, 0.05),
        rgb(0.35, 0.12, 0.95),
        rgb(1, 0.9, 0.2),
        rgb(0.95, 0.15, 0.35),
      ],
    ],
    edm: [
      [
        rgb(0.2, 0.62, 1),
        rgb(0.95, 0.92, 0.82),
        rgb(1, 0.28, 0.55),
        rgb(0.25, 0.9, 0.75),
      ],
      [
        rgb(1, 0.22, 0.45),
        rgb(1, 0.72, 0.12),
        rgb(0.35, 0.55, 1),
        rgb(0.95, 0.95, 1),
      ],
      [
        rgb(0.95, 0.95, 1),
        rgb(0.35, 0.5, 1),
        rgb(1, 0.45, 0.2),
        rgb(0.2, 0.85, 0.7),
      ],
    ],
  };
  const options = sets[genre];
  return options[Math.abs(seed) % options.length] ?? options[0] ?? [rgb(1, 1, 1)];
}