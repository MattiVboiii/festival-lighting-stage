import type { MusicGenre, SongSection } from "@/audio/types";
import { clamp01, type Rgb } from "@/core/math";
import type { PhraseFeel } from "@/lighting/show/phraseFeel";
import {
  layer,
  offLayer,
  sceneForKind,
  type ColorRole,
  type PhraseAction,
  type PhraseCast,
  type PhraseCue,
  type PhraseScene,
  type ShowStyle,
} from "@/lighting/show/rigCue";
import {
  buildupLook,
  looksForSection,
  styleSpread,
  type RigLook,
} from "@/lighting/show/rigLooks";
import type { Fixture } from "@/lighting/types";

export type {
  BarPattern,
  FixtureSlice,
  PhraseAction,
  PhraseCast,
  PhraseCue,
  PhraseMove,
  PhraseScene,
  ShowStyle,
} from "@/lighting/show/rigCue";

export { sceneForKind as sceneForPhrase };

function paletteColor(palette: Rgb[], index: number): Rgb {
  return palette[Math.abs(index) % palette.length] ?? palette[0]!;
}

function mixTowardWhite(color: Rgb, amount: number): Rgb {
  const mix = clamp01(amount);
  return {
    r: clamp01(color.r + (1 - color.r) * mix),
    g: clamp01(color.g + (1 - color.g) * mix),
    b: clamp01(color.b + (1 - color.b) * mix),
  };
}

export function showStyleFor(genre: MusicGenre, seed: number): ShowStyle {
  const styles: ShowStyle[] = ["wide", "tight", "sides", "hypnotic", "punch"];
  const bias: Record<MusicGenre, number> = {
    edm: 0,
    techno: 3,
    hardstyle: 4,
    hiphop: 2,
  };
  return styles[Math.abs(seed + bias[genre]) % styles.length] ?? "wide";
}

export function songLookKey(input: {
  bpm: number;
  durationSeconds: number;
  sectionCount: number;
}): number {
  return (
    Math.round(input.bpm) +
    Math.round(input.durationSeconds) * 3 +
    input.sectionCount * 11
  );
}

function colorsForPhrase(
  palette: Rgb[],
  phraseIndex: number,
  feel: PhraseFeel,
  kind: SongSection["kind"],
  progress: number,
): PhraseCue["colors"] {
  const primary = palette[0] ?? paletteColor(palette, 0);
  const accent = palette[1] ?? paletteColor(palette, 1);
  const white = palette[2] ?? paletteColor(palette, 2);
  const amber = palette[3] ?? paletteColor(palette, 3);
  const swap = Math.floor(phraseIndex / 2) % 2 === 1;
  const lead = swap ? accent : primary;
  const other = swap ? primary : accent;
  if (kind === "build-up") {
    const late = clamp01((progress - 0.45) / 0.55);
    return {
      color: mixTowardWhite(lead, late * 0.42),
      secondary: late > 0.45 ? white : other,
      wash: mixTowardWhite(lead, late * 0.28),
      accent: white,
    };
  }
  return {
    color: lead,
    secondary: feel.vocal > 0.32 ? amber : other,
    wash: swap ? white : lead,
    accent: feel.energy > 0.55 ? other : amber,
  };
}

function colorForRole(role: ColorRole, colors: PhraseCue["colors"]): Rgb {
  switch (role) {
    case "accent":
      return colors.accent;
    case "wash":
      return colors.wash;
    case "white":
      return colors.accent.r > 0.9 && colors.accent.g > 0.9
        ? colors.accent
        : colors.secondary;
    case "amber":
      return colors.secondary;
    case "primary":
    default:
      return colors.color;
  }
}

export function resolveLayerColor(
  role: ColorRole,
  colors: PhraseCue["colors"],
): Rgb {
  return colorForRole(role, colors);
}

function hashPick(
  seed: number,
  phraseIndex: number,
  sectionStart: number,
  songKey: number,
  count: number,
): number {
  return (
    Math.abs(
      Math.floor(
        seed * 17 + phraseIndex * 29 + sectionStart * 13 + songKey * 7,
      ),
    ) % Math.max(1, count)
  );
}

function pickLook(
  pool: RigLook[],
  seed: number,
  phraseIndex: number,
  sectionStart: number,
  songKey: number,
  previousName: string | undefined,
  previousBeamMove: PhraseAction | undefined,
): RigLook {
  if (pool.length === 0) {
    return buildupLook(0, "wide");
  }
  const start = hashPick(seed, phraseIndex, sectionStart, songKey, pool.length);
  for (let offset = 0; offset < pool.length; offset += 1) {
    const chosen = pool[(start + offset) % pool.length] ?? pool[0]!;
    const repeatsName =
      previousName !== undefined && chosen.name === previousName;
    const repeatsMove =
      previousBeamMove !== undefined &&
      previousBeamMove !== "hold" &&
      chosen.beams.action === previousBeamMove;
    if (!repeatsName && !repeatsMove) {
      return chosen;
    }
  }
  return pool[(start + 1) % pool.length] ?? pool[0]!;
}

function buildupStage(progress: number): 0 | 1 | 2 | 3 {
  if (progress < 0.28) {
    return 0;
  }
  if (progress < 0.55) {
    return 1;
  }
  if (progress < 0.8) {
    return 2;
  }
  return 3;
}

function intensityForScene(
  scene: PhraseScene,
  feel: PhraseFeel,
  progress: number,
): number {
  if (scene === "drop") {
    return clamp01(0.94 + feel.energy * 0.06);
  }
  if (scene === "build") {
    return clamp01(0.28 + progress * 0.62 + feel.energy * 0.06);
  }
  if (scene === "sparse") {
    return clamp01(0.3 + feel.energy * 0.22 + feel.vocal * 0.08);
  }
  if (scene === "vocal") {
    return clamp01(0.4 + feel.energy * 0.2);
  }
  if (scene === "break") {
    return clamp01(0.34 + feel.energy * 0.2);
  }
  return clamp01(0.46 + feel.density * 0.28);
}

function applyLayerFeel(
  source: LayerCueSafe,
  feel: PhraseFeel,
  scene: PhraseScene,
): LayerCueSafe {
  const next = { ...source };
  if (feel.vocal > 0.32 && scene !== "drop" && scene !== "build") {
    if (next.look === "aerial" || next.look === "tunnel") {
      next.intensity *= 0.85;
    }
  }
  return next;
}

type LayerCueSafe = RigLook["beams"];

function toCue(input: {
  look: RigLook;
  kind: SongSection["kind"];
  feel: PhraseFeel;
  palette: Rgb[];
  phraseIndex: number;
  progress: number;
  style: ShowStyle;
  genre: MusicGenre;
}): PhraseCue {
  const scene =
    input.look.scene === "build" || input.look.scene === "drop"
      ? input.look.scene
      : sceneForKind(input.kind, input.feel);
  const colors = colorsForPhrase(
    input.palette,
    input.phraseIndex,
    input.feel,
    input.kind,
    input.progress,
  );
  const intensity = intensityForScene(scene, input.feel, input.progress);
  let beams = applyLayerFeel(input.look.beams, input.feel, scene);
  let spots = applyLayerFeel(input.look.spots, input.feel, scene);
  let washes = applyLayerFeel(input.look.washes, input.feel, scene);
  let lasers = applyLayerFeel(input.look.lasers, input.feel, scene);
  let barsOn = input.look.barsOn;
  let barPattern = input.look.barPattern;
  let strobeHz = input.look.strobeHz;
  let moveBeats = input.look.moveBeats;

  if (
    input.feel.vocal > 0.32 &&
    input.kind !== "drop" &&
    input.kind !== "build-up"
  ) {
    spots = spots.on
      ? spots
      : layer({ look: "audience", intensity: 0.9, colorRole: "amber" });
    lasers = offLayer("fan");
  }

  if (input.genre === "hiphop") {
    lasers = offLayer("fan");
    washes = { ...washes, colorRole: "amber" };
    if (input.kind === "verse" || input.kind === "intro") {
      barPattern = "wash";
    }
    if (input.kind === "groove") {
      barsOn = true;
      barPattern = "chase";
    }
  }

  if (input.genre === "techno") {
    if (input.kind === "intro" || input.kind === "break") {
      beams = { ...beams, intensity: beams.intensity * 0.7 };
      washes = { ...washes, intensity: washes.intensity * 0.55 };
    }
    if (input.kind !== "build-up") {
      moveBeats = Math.max(moveBeats, 8);
    }
    if (input.kind === "drop" && input.phraseIndex % 2 === 1) {
      lasers = offLayer("fan");
    }
  }

  if (input.genre === "edm" && input.kind !== "drop") {
    lasers = offLayer("fan");
  }

  if (input.kind === "fake-drop") {
    lasers = offLayer("fan");
    beams = offLayer("fan");
    washes = { ...washes, intensity: washes.intensity * 0.7 };
  }

  if (
    input.kind === "intro" ||
    input.kind === "verse" ||
    input.kind === "break" ||
    input.kind === "outro" ||
    input.kind === "melodic"
  ) {
    lasers = offLayer("fan");
    strobeHz = 0;
  }

  const spread =
    input.look.spread === "linear"
      ? styleSpread(input.style)
      : input.look.spread;
  const cast: PhraseCast = {
    beams: beams.on,
    spots: spots.on,
    washes: washes.on,
    lasers: lasers.on,
    bars: barsOn,
  };
  const vocalLift = input.feel.vocal > 0.35 ? 1.08 : 1;

  return {
    name: input.look.name,
    scene,
    style: input.style,
    cast,
    beamSlice: beams.slice,
    spotSlice: spots.slice,
    washSlice: washes.slice,
    beamLook: beams.look,
    spotLook: spots.look,
    washLook: washes.look,
    laserLook: lasers.look,
    beamAction: beams.action,
    spotAction: spots.action,
    washAction: washes.action,
    laserAction: lasers.action,
    barPattern,
    amplitude: clamp01(
      input.look.amplitude + (scene === "drop" ? input.feel.energy * 0.04 : 0),
    ),
    moveBeats,
    barBeats: input.look.barBeats,
    intensity,
    beamIntensity: cast.beams
      ? intensity *
        beams.intensity *
        (scene === "vocal" || scene === "sparse" ? 0.7 : 1)
      : 0,
    spotIntensity: cast.spots
      ? clamp01(intensity * spots.intensity * vocalLift)
      : 0,
    washIntensity: cast.washes ? intensity * washes.intensity * 0.9 : 0,
    laserIntensity: cast.lasers
      ? intensity * lasers.intensity * (scene === "drop" ? 0.92 : 0.55)
      : 0,
    barIntensity: cast.bars ? intensity * input.look.barIntensity : 0,
    strobeHz,
    spread,
    transition: input.look.transition,
    colors,
  };
}

export function sliceFixtureIds(
  ids: string[],
  slice: PhraseCue["beamSlice"],
): string[] {
  if (ids.length <= 2 || slice === "all") {
    return ids;
  }
  if (slice === "odd") {
    return ids.filter((_, index) => index % 2 === 1);
  }
  if (slice === "even") {
    return ids.filter((_, index) => index % 2 === 0);
  }
  const mid = Math.ceil(ids.length / 2);
  return slice === "left" ? ids.slice(0, mid) : ids.slice(mid);
}

export function sliceFixturesByPosition(
  fixtures: readonly Fixture[],
  ids: string[],
  slice: PhraseCue["beamSlice"],
): string[] {
  const ordered = fixtures
    .filter((fixture) => ids.includes(fixture.id))
    .sort((a, b) => a.position.x - b.position.x || a.position.z - b.position.z)
    .map((fixture) => fixture.id);
  return sliceFixtureIds(ordered.length > 0 ? ordered : ids, slice);
}

export function cueForBuildup(input: {
  feel: PhraseFeel;
  palette: Rgb[];
  seed: number;
  phraseIndex: number;
  sectionStart: number;
  progress: number;
  previousBeamMove?: PhraseAction;
  genre?: MusicGenre;
  style?: ShowStyle;
}): PhraseCue {
  const progress = clamp01(input.progress);
  const genre = input.genre ?? "edm";
  const style = input.style ?? showStyleFor(genre, input.seed);
  const stage = buildupStage(progress);
  const look = buildupLook(stage, style);
  if (input.feel.vocal > 0.32 && stage === 0) {
    look.spots = layer({
      look: "audience",
      intensity: 0.8,
      colorRole: "amber",
    });
  }
  return toCue({
    look,
    kind: "build-up",
    feel: input.feel,
    palette: input.palette,
    phraseIndex: input.phraseIndex,
    progress,
    style,
    genre,
  });
}

export function cueForPhrase(input: {
  kind: SongSection["kind"];
  feel: PhraseFeel;
  palette: Rgb[];
  seed: number;
  phraseIndex: number;
  sectionStart: number;
  progress: number;
  previousBeamMove?: PhraseAction;
  previousLookName?: string;
  genre?: MusicGenre;
  style?: ShowStyle;
  songKey?: number;
}): PhraseCue {
  const genre = input.genre ?? "edm";
  const style = input.style ?? showStyleFor(genre, input.seed);
  if (input.kind === "build-up") {
    return cueForBuildup({ ...input, genre, style });
  }
  const pool = looksForSection(input.kind, input.feel);
  const look = pickLook(
    pool,
    input.seed,
    input.phraseIndex,
    input.sectionStart,
    input.songKey ?? 0,
    input.previousLookName,
    input.previousBeamMove,
  );
  return toCue({
    look,
    kind: input.kind,
    feel: input.feel,
    palette: input.palette,
    phraseIndex: input.phraseIndex,
    progress: input.progress,
    style,
    genre,
  });
}
