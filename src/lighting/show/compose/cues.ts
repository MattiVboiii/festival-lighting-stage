import type { MusicGenre, SongSection } from "@/audio/types";
import { clamp01 } from "@/core/math";
import {
  colorsForComposition,
  type PhraseColors,
} from "@/lighting/show/compose/color";
import { chooseSpatialMode } from "@/lighting/show/compose/spatial";
import { chooseTrajectoryKind } from "@/lighting/show/paths/trajectories";
import type { PhraseFeel } from "@/lighting/show/phraseFeel";
import {
  sceneForKind,
  type PhraseAction,
  type PhraseCast,
  type PhraseCue,
  type PhraseScene,
  type ShowStyle,
} from "@/lighting/show/rigCue";
import { fnv1a32, hashToUnit } from "@/lighting/show/score/hash";
import type { SpatialMotionMode, TrajectoryKind } from "@/lighting/show/types";

export interface ProceduralCue extends PhraseCue {
  spatialMode: SpatialMotionMode;
  trajectoryKind: TrajectoryKind;
  reasons: string[];
}

function styleFromSeed(genre: MusicGenre, seed: number): ShowStyle {
  const styles: ShowStyle[] = ["wide", "tight", "sides", "hypnotic", "punch"];
  return styles[Math.abs(seed + genre.length) % styles.length] ?? "wide";
}

function intensityForScene(
  scene: PhraseScene,
  feel: PhraseFeel,
  progress: number,
): number {
  if (scene === "drop") {
    return clamp01(0.92 + feel.energy * 0.08);
  }
  if (scene === "build") {
    return clamp01(0.3 + progress * 0.6 + feel.energy * 0.06);
  }
  if (scene === "sparse") {
    return clamp01(0.28 + feel.energy * 0.22);
  }
  if (scene === "vocal") {
    return clamp01(0.4 + feel.energy * 0.18);
  }
  if (scene === "break") {
    return clamp01(0.32 + feel.energy * 0.2);
  }
  return clamp01(0.46 + feel.density * 0.26);
}

export function varyRepeatedCue(
  cue: ProceduralCue,
  seedUnit: number,
): ProceduralCue {
  const nextAction: PhraseAction =
    cue.beamAction === "chase"
      ? "alternating"
      : cue.beamAction === "alternating"
        ? "sweep"
        : cue.beamAction === "sweep"
          ? "wave"
          : "tilt-wave";
  const nextSpatial: SpatialMotionMode =
    cue.spatialMode === "symmetry"
      ? "oppose"
      : cue.spatialMode === "oppose"
        ? "mirror"
        : cue.spatialMode === "mirror"
          ? "layered"
          : "sequential";
  const nextLook =
    cue.beamLook === "fan"
      ? "cross"
      : cue.beamLook === "cross"
        ? "aerial"
        : "fan";
  return {
    ...cue,
    beamAction: nextAction,
    spatialMode: nextSpatial,
    beamLook: seedUnit > 0.5 ? nextLook : cue.beamLook,
    name: `${cue.scene}-${nextSpatial}-${nextAction}`,
    reasons: [
      ...cue.reasons,
      "Varied movement and spatial mode because the previous phrase was too similar.",
    ],
  };
}

export function composePhraseCue(input: {
  kind: SongSection["kind"];
  feel: PhraseFeel;
  seed: number;
  phraseIndex: number;
  sectionStart: number;
  progress: number;
  genre: MusicGenre;
  fingerprint: string;
  previous?: ProceduralCue;
  colors?: PhraseColors;
}): ProceduralCue {
  const scene = sceneForKind(input.kind, input.feel);
  const seedUnit = hashToUnit(
    fnv1a32(
      `${input.fingerprint}:${input.seed}:${input.phraseIndex}:${input.sectionStart}:${input.kind}`,
    ),
  );
  const reasons: string[] = [];
  const colors =
    input.colors ??
    colorsForComposition({
      genre: input.genre,
      fingerprint: input.fingerprint,
      seed: input.seed,
      kind: input.kind,
      feel: input.feel,
      progress: input.progress,
      phraseIndex: input.phraseIndex,
    });
  const spatialMode = chooseSpatialMode({
    seedUnit,
    scene,
    previous: input.previous?.spatialMode,
  });
  const intensity = intensityForScene(scene, input.feel, input.progress);
  const vocal =
    input.feel.vocal > 0.32 &&
    input.kind !== "drop" &&
    input.kind !== "build-up";
  const sparse =
    scene === "sparse" || input.kind === "intro" || input.kind === "outro";
  const drop = scene === "drop";
  const build = scene === "build";

  let beamLook: PhraseCue["beamLook"] = sparse
    ? "aerial"
    : drop
      ? "fan"
      : vocal
        ? "cross"
        : "fan";
  let spotLook: PhraseCue["spotLook"] = vocal
    ? "audience"
    : drop
      ? "fan"
      : "center";
  const washLook: PhraseCue["washLook"] = "floor";
  const laserLook: PhraseCue["laserLook"] = "fan";
  let beamAction: PhraseAction = sparse
    ? "tilt-wave"
    : drop
      ? "alternating"
      : vocal
        ? "wave"
        : "sweep";
  let spotAction: PhraseAction =
    drop || sparse ? "hold" : vocal ? "hold" : "wave";
  let washAction: PhraseAction = drop || sparse ? "hold" : "tilt-wave";
  const laserAction: PhraseAction = "hold";
  let moveBeats = sparse ? 8 : drop ? 4 : 8;
  let barBeats = sparse ? 8 : drop ? 2 : 4;
  let amplitude = sparse ? 0.16 : drop ? 0.28 : 0.22;
  let strobeHz = 0;

  if (build) {
    beamLook =
      input.progress < 0.35 ? "aerial" : input.progress < 0.7 ? "fan" : "cross";
    beamAction =
      input.progress < 0.35
        ? "tilt-wave"
        : input.progress < 0.7
          ? "sweep"
          : "chase";
    moveBeats = input.progress < 0.3 ? 8 : input.progress < 0.65 ? 4 : 2;
    barBeats = input.progress < 0.3 ? 8 : input.progress < 0.65 ? 4 : 2;
    amplitude = 0.14 + input.progress * 0.08;
    spotAction = input.progress > 0.45 ? "wave" : "hold";
    washAction = "tilt-wave";
    reasons.push(
      "Build-up opens aerial, then tightens movement toward the drop.",
    );
  } else if (!sparse && input.feel.shape === "building") {
    beamAction = "sweep";
    amplitude = Math.max(amplitude, 0.18);
    reasons.push("Rising phrase energy opens a longer sweep.");
  } else if (!sparse && input.feel.shape === "impact") {
    beamLook = "cross";
    beamAction = "chase";
    reasons.push("Central energy peak maps to a cross/chase impact picture.");
  } else if (input.feel.shape === "decaying") {
    beamAction = "wave";
    amplitude *= 0.85;
    reasons.push("Decaying energy keeps a softer wave rather than a punch.");
  } else if (input.feel.shape === "steady" && input.genre === "techno") {
    beamAction = seedUnit < 0.5 ? "wave" : "tilt-wave";
    moveBeats = 8;
    reasons.push("Steady techno energy uses long hypnotic waves.");
  }

  if (drop) {
    beamAction = input.phraseIndex % 2 === 0 ? "alternating" : "chase";
    spotAction = "hold";
    washAction = "hold";
    strobeHz = input.phraseIndex % 3 === 0 ? 6 : 0;
    reasons.push(
      "Drop phrase uses held spots/washes with rhythmic beam toggling.",
    );
  }
  if (vocal) {
    spotLook = "audience";
    spotAction = "hold";
    reasons.push("Vocal occupancy puts front spots on the audience.");
  }
  if (sparse) {
    beamLook = "aerial";
    beamAction = beamAction === "chase" ? "tilt-wave" : beamAction;
    reasons.push("Quiet section keeps a sparse aerial composition.");
  }
  if (input.previous && beamAction === input.previous.beamAction) {
    beamAction =
      beamAction === "chase"
        ? "alternating"
        : beamAction === "alternating"
          ? "sweep"
          : "wave";
    reasons.push("Changed beam action to avoid repeating the previous phrase.");
  }

  const lasersOn =
    drop && input.kind !== "fake-drop" && !vocal && input.genre !== "hiphop";
  const spotsOn =
    !sparse || vocal || (build && input.progress > 0.28) || scene === "break";
  const beamsOn = input.kind !== "fake-drop";
  const cast: PhraseCast = {
    beams: beamsOn,
    spots: spotsOn,
    washes: true,
    lasers: lasersOn,
    bars: !sparse || input.progress > 0.2,
  };
  const trajectoryKind = drop
    ? seedUnit < 0.5
      ? "bezier"
      : "spline"
    : chooseTrajectoryKind(
        input.feel.shape ?? "steady",
        input.feel.energy,
        seedUnit,
      );

  return {
    name: `${scene}-${spatialMode}-${beamAction}`,
    scene,
    style: styleFromSeed(input.genre, input.seed),
    cast,
    beamSlice: sparse ? (seedUnit < 0.5 ? "even" : "odd") : "all",
    spotSlice: vocal ? "all" : drop ? "all" : "all",
    washSlice: sparse && seedUnit > 0.6 ? "left" : "all",
    beamLook,
    spotLook,
    washLook,
    laserLook,
    beamAction,
    spotAction,
    washAction,
    laserAction,
    barPattern: drop ? "alternating" : sparse ? "wash" : "chase",
    amplitude,
    moveBeats,
    barBeats,
    intensity,
    beamIntensity: cast.beams ? intensity * (sparse ? 0.62 : 0.96) : 0,
    spotIntensity: cast.spots ? clamp01(intensity * (vocal ? 0.95 : 0.72)) : 0,
    washIntensity: intensity * (sparse ? 0.58 : 0.82),
    laserIntensity: cast.lasers ? intensity * 0.88 : 0,
    barIntensity: cast.bars ? intensity * 0.7 : 0,
    strobeHz,
    spread:
      spatialMode === "oppose" || spatialMode === "mirror"
        ? "left-right"
        : spatialMode === "sequential"
          ? "linear"
          : drop
            ? "odd-even"
            : "wings2",
    transition: drop ? "snap" : "sine",
    colors,
    spatialMode,
    trajectoryKind,
    reasons,
  };
}
