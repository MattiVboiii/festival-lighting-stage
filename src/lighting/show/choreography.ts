import type { SongSection } from "@/audio/types";
import { clamp01, type Rgb } from "@/core/math";
import type { PhraseFeel } from "@/lighting/show/phraseFeel";
import { type PositionLook } from "@/lighting/show/positions";

export type PhraseMove =
  | "sweep"
  | "circle"
  | "wave"
  | "tilt-wave"
  | "alternating";

export type PhraseAction = "hold" | PhraseMove;

export type BarPattern = "wash" | "chase" | "color-chase" | "alternating";

export type FixtureSlice = "all" | "odd" | "even" | "left" | "right";

export type PhraseScene =
  | "sparse"
  | "vocal"
  | "break"
  | "groove"
  | "build"
  | "drop";

export interface PhraseCast {
  beams: boolean;
  spots: boolean;
  washes: boolean;
  lasers: boolean;
  bars: boolean;
}

export interface PhraseCue {
  scene: PhraseScene;
  cast: PhraseCast;
  beamSlice: FixtureSlice;
  spotSlice: FixtureSlice;
  washSlice: FixtureSlice;
  beamLook: PositionLook;
  spotLook: PositionLook;
  washLook: PositionLook;
  laserLook: PositionLook;
  beamAction: PhraseAction;
  spotAction: PhraseAction;
  washAction: PhraseAction;
  laserAction: PhraseAction;
  barPattern: BarPattern;
  amplitude: number;
  moveBeats: number;
  barBeats: number;
  intensity: number;
  beamIntensity: number;
  spotIntensity: number;
  washIntensity: number;
  laserIntensity: number;
  barIntensity: number;
  colors: { color: Rgb; secondary: Rgb; wash: Rgb; accent: Rgb };
}

const GROOVE_RHYTHM: PhraseMove[] = ["alternating", "tilt-wave"];
const QUIET_MOVES: PhraseMove[] = ["tilt-wave", "wave"];

function hashCue(
  seed: number,
  phraseIndex: number,
  sectionStart: number,
  feel: PhraseFeel,
): number {
  return Math.abs(
    Math.floor(
      seed * 17 +
        phraseIndex * 29 +
        sectionStart * 13 +
        feel.energy * 97 +
        feel.low * 53 +
        feel.vocal * 41 +
        feel.kickRate * 31 +
        feel.hatRate * 19 +
        feel.flux * 23,
    ),
  );
}

function pick<T>(items: readonly T[], hash: number, salt: number): T {
  const index = Math.abs(hash + salt * 11) % items.length;
  return items[index] ?? items[0]!;
}

function pickDifferent<T>(
  items: readonly T[],
  hash: number,
  salt: number,
  avoid: T | undefined,
): T {
  const first = pick(items, hash, salt);
  if (avoid === undefined || items.length < 2 || first !== avoid) {
    return first;
  }
  return pick(items, hash + 1, salt);
}

function paletteColor(palette: Rgb[], index: number): Rgb {
  return palette[Math.abs(index) % palette.length] ?? palette[0]!;
}

function colorsForPhrase(
  palette: Rgb[],
  phraseIndex: number,
  feel: PhraseFeel,
): PhraseCue["colors"] {
  const primary = palette[0] ?? paletteColor(palette, 0);
  const accent = palette[1] ?? paletteColor(palette, 1);
  const white = palette[2] ?? paletteColor(palette, 2);
  const amber = palette[3] ?? paletteColor(palette, 3);
  const majorLook = Math.floor(phraseIndex / 2) % 2 === 0;
  const wash = majorLook ? primary : white;
  const secondary = feel.vocal > 0.32 ? amber : accent;
  return {
    color: primary,
    secondary,
    wash,
    accent: feel.energy > 0.55 ? accent : amber,
  };
}

function mixTowardWhite(color: Rgb, amount: number): Rgb {
  const mix = clamp01(amount);
  return {
    r: clamp01(color.r + (1 - color.r) * mix),
    g: clamp01(color.g + (1 - color.g) * mix),
    b: clamp01(color.b + (1 - color.b) * mix),
  };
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

function colorsForBuildup(
  palette: Rgb[],
  progress: number,
): PhraseCue["colors"] {
  const primary = palette[0] ?? paletteColor(palette, 0);
  const accent = palette[1] ?? paletteColor(palette, 1);
  const white = palette[2] ?? paletteColor(palette, 2);
  const late = clamp01((progress - 0.45) / 0.55);
  return {
    color: mixTowardWhite(primary, late * 0.42),
    secondary: late > 0.45 ? white : accent,
    wash: mixTowardWhite(primary, late * 0.28),
    accent: white,
  };
}

export function cueForBuildup(input: {
  feel: PhraseFeel;
  palette: Rgb[];
  seed: number;
  phraseIndex: number;
  sectionStart: number;
  progress: number;
  previousBeamMove?: PhraseAction;
}): PhraseCue {
  const progress = clamp01(input.progress);
  const stage = buildupStage(progress);
  const hash = hashCue(
    input.seed,
    input.phraseIndex,
    input.sectionStart,
    input.feel,
  );
  const vocal = input.feel.vocal > 0.32;
  const cast: PhraseCast = {
    beams: true,
    spots: stage >= 1 || vocal,
    washes: true,
    lasers: false,
    bars: stage >= 1 || vocal || input.feel.hatRate > 0.28,
  };
  const beamLooks: PositionLook[] = ["aerial", "aerial", "fan", "cross"];
  const spotLooks: PositionLook[] = ["center", "center", "aerial", "audience"];
  const washLooks: PositionLook[] = ["floor", "floor", "audience", "floor"];
  const beamMoves: PhraseMove[] =
    stage === 0
      ? ["tilt-wave"]
      : stage === 1
        ? ["tilt-wave", "sweep"]
        : stage === 2
          ? ["alternating", "sweep"]
          : ["alternating"];
  const intensity = clamp01(0.28 + progress * 0.62 + input.feel.energy * 0.06);
  const beamAction = movingAction(beamMoves, hash, 6, input.previousBeamMove);

  return {
    scene: "build",
    cast,
    beamSlice: stage === 0 ? (hash % 2 === 0 ? "even" : "odd") : "all",
    spotSlice: "all",
    washSlice: "all",
    beamLook: beamLooks[stage] ?? "aerial",
    spotLook: vocal && stage < 2 ? "audience" : (spotLooks[stage] ?? "center"),
    washLook: washLooks[stage] ?? "floor",
    laserLook: "fan",
    beamAction,
    spotAction: stage >= 2 ? "alternating" : "hold",
    washAction: "hold",
    laserAction: "hold",
    barPattern: stage === 0 ? "wash" : stage === 1 ? "chase" : "color-chase",
    amplitude: clamp01(0.14 + progress * 0.22 + input.feel.flux * 0.05),
    moveBeats: stage === 0 ? 8 : stage === 1 ? 4 : 2,
    barBeats: stage === 0 ? 8 : stage === 1 ? 4 : stage === 2 ? 2 : 1,
    intensity,
    ...groupIntensities("build", cast, intensity, input.feel),
    colors: colorsForBuildup(input.palette, progress),
  };
}

export function sceneForPhrase(
  kind: SongSection["kind"],
  feel: PhraseFeel,
): PhraseScene {
  if (kind === "drop" || kind === "fake-drop") {
    return "drop";
  }
  if (kind === "build-up") {
    return "build";
  }
  if (feel.vocal > 0.32) {
    return "vocal";
  }
  if (kind === "intro" || kind === "outro" || feel.energy < 0.26) {
    return "sparse";
  }
  if (kind === "break" || kind === "melodic") {
    return "break";
  }
  return "groove";
}

export function sliceFixtureIds(ids: string[], slice: FixtureSlice): string[] {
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

function movingAction(
  moves: readonly PhraseMove[],
  hash: number,
  salt: number,
  previous: PhraseAction | undefined,
): PhraseAction {
  const avoid = previous && previous !== "hold" ? previous : undefined;
  return pickDifferent(moves, hash, salt, avoid);
}

function castForScene(
  scene: PhraseScene,
  kind: SongSection["kind"],
  feel: PhraseFeel,
  progress: number,
  hash: number,
): PhraseCast {
  if (scene === "drop") {
    return {
      beams: true,
      spots: true,
      washes: true,
      lasers: true,
      bars: true,
    };
  }
  if (scene === "vocal") {
    return {
      beams: hash % 5 === 0 && feel.energy > 0.45,
      spots: true,
      washes: true,
      lasers: false,
      bars: true,
    };
  }
  if (scene === "sparse") {
    return {
      beams: kind !== "outro" || progress < 0.55,
      spots: feel.vocal > 0.28,
      washes: true,
      lasers: false,
      bars: feel.energy > 0.18 || feel.hatRate > 0.2,
    };
  }
  if (scene === "break") {
    return {
      beams: feel.energy > 0.34 || hash % 2 === 0,
      spots: true,
      washes: true,
      lasers: false,
      bars: true,
    };
  }
  return {
    beams: true,
    spots: hash % 3 !== 0,
    washes: true,
    lasers: false,
    bars: true,
  };
}

function slicesForScene(
  scene: PhraseScene,
  hash: number,
): Pick<PhraseCue, "beamSlice" | "spotSlice" | "washSlice"> {
  if (scene === "drop") {
    return { beamSlice: "all", spotSlice: "all", washSlice: "all" };
  }
  if (scene === "vocal") {
    return {
      beamSlice: "odd",
      spotSlice: "all",
      washSlice: hash % 2 === 0 ? "all" : "odd",
    };
  }
  if (scene === "sparse") {
    return {
      beamSlice: hash % 2 === 0 ? "odd" : "even",
      spotSlice: "all",
      washSlice: hash % 3 === 0 ? "odd" : "all",
    };
  }
  if (scene === "break") {
    return {
      beamSlice: hash % 2 === 0 ? "even" : "odd",
      spotSlice: hash % 2 === 0 ? "left" : "right",
      washSlice: "all",
    };
  }
  return {
    beamSlice: "all",
    spotSlice: hash % 2 === 0 ? "left" : "right",
    washSlice: "all",
  };
}

function looksForPhrase(
  scene: PhraseScene,
  feel: PhraseFeel,
  hash: number,
): Pick<PhraseCue, "beamLook" | "spotLook" | "washLook" | "laserLook"> {
  const vocalLooks: PositionLook[] = ["audience", "center", "floor"];
  if (scene === "vocal") {
    return {
      beamLook: "aerial",
      spotLook: pick(vocalLooks, hash, 2),
      washLook: "floor",
      laserLook: "aerial",
    };
  }
  if (scene === "sparse") {
    return {
      beamLook: pick(["aerial", "fan"] as PositionLook[], hash, 1),
      spotLook: pick(vocalLooks, hash, 2),
      washLook: pick(["floor", "audience"] as PositionLook[], hash, 4),
      laserLook: "aerial",
    };
  }
  if (scene === "break") {
    return {
      beamLook: pick(["aerial", "fan", "center"] as PositionLook[], hash, 1),
      spotLook: feel.vocal > 0.22 ? pick(vocalLooks, hash, 2) : "audience",
      washLook: "floor",
      laserLook: "aerial",
    };
  }
  if (scene === "drop") {
    return {
      beamLook: pick(["fan", "cross", "aerial"] as PositionLook[], hash, 1),
      spotLook: pick(["fan", "cross", "audience"] as PositionLook[], hash, 3),
      washLook: pick(["floor", "audience"] as PositionLook[], hash, 4),
      laserLook: pick(["fan", "cross"] as PositionLook[], hash, 5),
    };
  }
  return {
    beamLook: pick(["fan", "cross", "audience"] as PositionLook[], hash, 1),
    spotLook: pick(["audience", "fan", "center"] as PositionLook[], hash, 3),
    washLook: "floor",
    laserLook: "fan",
  };
}

function actionsForPhrase(
  scene: PhraseScene,
  hash: number,
  previousBeamAction: PhraseAction | undefined,
): Pick<PhraseCue, "beamAction" | "spotAction" | "washAction" | "laserAction"> {
  if (scene === "drop") {
    return {
      beamAction: "alternating",
      spotAction: "hold",
      washAction: "hold",
      laserAction: "hold",
    };
  }
  if (scene === "vocal") {
    return {
      beamAction: "hold",
      spotAction: hash % 2 === 0 ? "alternating" : "hold",
      washAction: "hold",
      laserAction: "hold",
    };
  }
  if (scene === "sparse") {
    const featured = hash % 2 === 0 ? "beams" : "washes";
    return {
      beamAction:
        featured === "beams"
          ? movingAction(QUIET_MOVES, hash, 6, previousBeamAction)
          : "hold",
      spotAction: "hold",
      washAction: featured === "washes" ? "alternating" : "hold",
      laserAction: "hold",
    };
  }
  if (scene === "break") {
    return {
      beamAction: hash % 2 === 0 ? "alternating" : "hold",
      spotAction: "hold",
      washAction: hash % 2 === 0 ? "hold" : "alternating",
      laserAction: "hold",
    };
  }
  return {
    beamAction: movingAction(GROOVE_RHYTHM, hash, 6, previousBeamAction),
    spotAction: hash % 2 === 0 ? "alternating" : "hold",
    washAction: "hold",
    laserAction: "hold",
  };
}

function barPatternForPhrase(
  scene: PhraseScene,
  feel: PhraseFeel,
  hash: number,
): BarPattern {
  if (scene === "sparse" || scene === "vocal") {
    return feel.hatRate > 0.35 ? "color-chase" : "wash";
  }
  if (scene === "drop") {
    return pick(["color-chase", "chase"], hash, 10);
  }
  if (feel.hatRate > 0.55 || feel.kickRate > 0.7) {
    return pick(["color-chase", "chase", "alternating"], hash, 10);
  }
  return pick(["color-chase", "wash", "chase"], hash, 10);
}

function amplitudeForPhrase(scene: PhraseScene, feel: PhraseFeel): number {
  if (scene === "drop") {
    return clamp01(0.2 + feel.energy * 0.08);
  }
  if (scene === "sparse") {
    return clamp01(0.12 + feel.energy * 0.08);
  }
  if (scene === "vocal" || scene === "break") {
    return clamp01(0.12 + feel.energy * 0.08);
  }
  return clamp01(0.18 + feel.density * 0.12);
}

function intensityForPhrase(scene: PhraseScene, feel: PhraseFeel): number {
  if (scene === "drop") {
    return clamp01(0.94 + feel.energy * 0.06);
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

function groupIntensities(
  scene: PhraseScene,
  cast: PhraseCast,
  intensity: number,
  feel: PhraseFeel,
): Pick<
  PhraseCue,
  | "beamIntensity"
  | "spotIntensity"
  | "washIntensity"
  | "laserIntensity"
  | "barIntensity"
> {
  const vocalLift = feel.vocal > 0.35 ? 1.08 : 1;
  return {
    beamIntensity: cast.beams
      ? intensity * (scene === "vocal" || scene === "sparse" ? 0.62 : 1)
      : 0,
    spotIntensity: cast.spots ? clamp01(intensity * vocalLift) : 0,
    washIntensity: cast.washes ? intensity * 0.82 : 0,
    laserIntensity: cast.lasers
      ? intensity * (scene === "drop" ? 0.92 : 0.55)
      : 0,
    barIntensity: cast.bars ? intensity * 0.78 : 0,
  };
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
}): PhraseCue {
  if (input.kind === "build-up") {
    return cueForBuildup(input);
  }
  const hash = hashCue(
    input.seed,
    input.phraseIndex,
    input.sectionStart,
    input.feel,
  );
  const scene = sceneForPhrase(input.kind, input.feel);
  const cast = castForScene(
    scene,
    input.kind,
    input.feel,
    input.progress,
    hash,
  );
  const looks = looksForPhrase(scene, input.feel, hash);
  const actions = actionsForPhrase(scene, hash, input.previousBeamMove);
  const intensity = intensityForPhrase(scene, input.feel);
  const drive = scene === "drop";

  return {
    scene,
    cast,
    ...slicesForScene(scene, hash),
    ...looks,
    ...actions,
    barPattern: barPatternForPhrase(scene, input.feel, hash),
    amplitude: amplitudeForPhrase(scene, input.feel),
    moveBeats: drive ? (input.feel.hatRate > 0.5 ? 4 : 6) : 8,
    barBeats: input.feel.hatRate > 0.45 ? 2 : input.feel.energy > 0.55 ? 4 : 8,
    intensity,
    ...groupIntensities(scene, cast, intensity, input.feel),
    colors: colorsForPhrase(input.palette, input.phraseIndex, input.feel),
  };
}
