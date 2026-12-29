import { clamp01, type Rgb } from "@/core/math";
import {
  disciplinedPaletteForGenre,
  type ShowGenre,
} from "@/lighting/show/genre";
import type { PhraseFeel } from "@/lighting/show/phraseFeel";
import { fnv1a32 } from "@/lighting/show/score/hash";

export interface PhraseColors {
  color: Rgb;
  secondary: Rgb;
  wash: Rgb;
  accent: Rgb;
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const amount = clamp01(t);
  return {
    r: clamp01(a.r + (b.r - a.r) * amount),
    g: clamp01(a.g + (b.g - a.g) * amount),
    b: clamp01(a.b + (b.b - a.b) * amount),
  };
}

function mixTowardWhite(color: Rgb, amount: number): Rgb {
  return mix(color, { r: 0.96, g: 0.96, b: 1 }, amount);
}

export function songPalette(
  genre: ShowGenre,
  fingerprint: string,
  seed: number,
) {
  const key = fnv1a32(`${fingerprint}:${seed}:${genre}`);
  return disciplinedPaletteForGenre(genre, key);
}

export function colorsForComposition(input: {
  genre: ShowGenre;
  fingerprint: string;
  seed: number;
  kind: string;
  feel: PhraseFeel;
  progress: number;
  phraseIndex: number;
  previous?: PhraseColors;
}): PhraseColors {
  const palette = songPalette(input.genre, input.fingerprint, input.seed);
  const identityShift = (fnv1a32(input.fingerprint) % 7) / 18;
  const primary = mix(palette.primary, palette.accent, identityShift * 0.25);
  const accent = mix(palette.accent, palette.primary, identityShift * 0.18);

  if (input.kind === "build-up") {
    const late = clamp01((input.progress - 0.4) / 0.6);
    return {
      color: mixTowardWhite(primary, late * 0.38),
      secondary: late > 0.5 ? palette.white : accent,
      wash: mixTowardWhite(primary, late * 0.22),
      accent: palette.white,
    };
  }
  if (input.kind === "intro" || input.kind === "outro") {
    return {
      color: mix(primary, palette.amber, 0.18),
      secondary: palette.amber,
      wash: mix(primary, palette.white, 0.12),
      accent: accent,
    };
  }
  if (input.kind === "break" || input.kind === "melodic" || input.feel.vocal > 0.35) {
    return {
      color: mix(primary, palette.amber, 0.28),
      secondary: palette.amber,
      wash: mix(palette.amber, primary, 0.35),
      accent: palette.white,
    };
  }
  if (input.kind === "drop") {
    const develop = input.phraseIndex % 3 === 2;
    return {
      color: develop ? accent : primary,
      secondary: develop ? primary : accent,
      wash: mix(primary, palette.white, 0.08),
      accent: (input.feel.peak ?? input.feel.energy) > 0.78 ? palette.white : accent,
    };
  }

  const next = {
    color: primary,
    secondary: accent,
    wash: mix(primary, palette.white, 0.1),
    accent: input.feel.energy > 0.55 ? accent : palette.amber,
  };
  if (!input.previous) {
    return next;
  }
  return {
    color: mix(input.previous.color, next.color, 0.72),
    secondary: mix(input.previous.secondary, next.secondary, 0.72),
    wash: mix(input.previous.wash, next.wash, 0.72),
    accent: mix(input.previous.accent, next.accent, 0.72),
  };
}
