import type { SongSection } from "@/audio/types";
import type { PhraseFeel } from "@/lighting/show/phraseFeel";
import type { PhaserSpread, PhaserTransition } from "@/lighting/show/phaser";
import {
  layer,
  offLayer,
  type BarPattern,
  type LayerCue,
  type PhraseScene,
  type ShowStyle,
} from "@/lighting/show/rigCue";

export interface RigLook {
  name: string;
  scene: PhraseScene;
  beams: LayerCue;
  spots: LayerCue;
  washes: LayerCue;
  lasers: LayerCue;
  barsOn: boolean;
  barPattern: BarPattern;
  barIntensity: number;
  moveBeats: number;
  barBeats: number;
  amplitude: number;
  strobeHz: number;
  spread: PhaserSpread;
  transition: PhaserTransition;
}

function look(
  partial: Omit<RigLook, "lasers" | "strobeHz" | "spread" | "transition"> &
    Partial<Pick<RigLook, "lasers" | "strobeHz" | "spread" | "transition">>,
): RigLook {
  return {
    lasers: offLayer("fan"),
    strobeHz: 0,
    spread: "linear",
    transition: "sine",
    ...partial,
  };
}

const INTRO_LOOKS: RigLook[] = [
  look({
    name: "veil",
    scene: "sparse",
    beams: layer({
      slice: "even",
      look: "aerial",
      action: "tilt-wave",
      intensity: 0.72,
    }),
    spots: offLayer("center"),
    washes: layer({ look: "floor", intensity: 0.7, colorRole: "wash" }),
    barsOn: true,
    barPattern: "wash",
    barIntensity: 0.55,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.14,
    spread: "wings2",
  }),
  look({
    name: "sidelight",
    scene: "sparse",
    beams: layer({
      slice: "right",
      look: "aerial",
      action: "hold",
      intensity: 0.55,
    }),
    spots: offLayer("center"),
    washes: layer({
      slice: "left",
      look: "floor",
      action: "alternating",
      intensity: 0.78,
      colorRole: "wash",
    }),
    barsOn: true,
    barPattern: "chase",
    barIntensity: 0.48,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.12,
    spread: "left-right",
  }),
  look({
    name: "canopy",
    scene: "sparse",
    beams: layer({
      slice: "odd",
      look: "aerial",
      action: "wave",
      intensity: 0.68,
    }),
    spots: offLayer("center"),
    washes: layer({ look: "audience", intensity: 0.58, colorRole: "wash" }),
    barsOn: true,
    barPattern: "wash",
    barIntensity: 0.42,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.13,
    spread: "linear",
  }),
  look({
    name: "glow-bars",
    scene: "sparse",
    beams: layer({
      slice: "odd",
      look: "aerial",
      action: "tilt-wave",
      intensity: 0.5,
    }),
    spots: offLayer("center"),
    washes: layer({ look: "floor", intensity: 0.62, colorRole: "amber" }),
    barsOn: true,
    barPattern: "color-chase",
    barIntensity: 0.7,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.12,
    spread: "odd-even",
  }),
];

const VERSE_LOOKS: RigLook[] = [
  look({
    name: "key-halo",
    scene: "vocal",
    beams: layer({
      slice: "odd",
      look: "aerial",
      action: "hold",
      intensity: 0.42,
    }),
    spots: layer({ look: "center", intensity: 1, colorRole: "amber" }),
    washes: layer({ look: "floor", intensity: 0.7, colorRole: "wash" }),
    barsOn: true,
    barPattern: "wash",
    barIntensity: 0.62,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.12,
  }),
  look({
    name: "amber-frame",
    scene: "vocal",
    beams: offLayer("aerial"),
    spots: layer({ look: "audience", intensity: 0.95, colorRole: "amber" }),
    washes: layer({ look: "floor", intensity: 0.82, colorRole: "amber" }),
    barsOn: true,
    barPattern: "wash",
    barIntensity: 0.58,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.12,
  }),
  look({
    name: "whisper-cross",
    scene: "vocal",
    beams: layer({
      slice: "all",
      look: "cross",
      action: "hold",
      intensity: 0.48,
    }),
    spots: layer({ look: "center", intensity: 0.9, colorRole: "white" }),
    washes: layer({ look: "floor", intensity: 0.66, colorRole: "wash" }),
    barsOn: true,
    barPattern: "color-chase",
    barIntensity: 0.5,
    moveBeats: 8,
    barBeats: 4,
    amplitude: 0.12,
  }),
  look({
    name: "vocal-bed",
    scene: "groove",
    beams: layer({
      slice: "even",
      look: "fan",
      action: "tilt-wave",
      intensity: 0.7,
    }),
    spots: layer({ look: "audience", intensity: 0.72, colorRole: "amber" }),
    washes: layer({ look: "floor", intensity: 0.74, colorRole: "wash" }),
    barsOn: true,
    barPattern: "chase",
    barIntensity: 0.64,
    moveBeats: 8,
    barBeats: 4,
    amplitude: 0.16,
    spread: "wings2",
  }),
];

const GROOVE_LOOKS: RigLook[] = [
  look({
    name: "odd-even-punch",
    scene: "groove",
    beams: layer({ look: "fan", action: "alternating", intensity: 1 }),
    spots: layer({ look: "fan", intensity: 0.55, colorRole: "accent" }),
    washes: layer({ look: "floor", intensity: 0.7, colorRole: "wash" }),
    barsOn: true,
    barPattern: "alternating",
    barIntensity: 0.78,
    moveBeats: 4,
    barBeats: 2,
    amplitude: 0.18,
    spread: "odd-even",
    transition: "snap",
  }),
  look({
    name: "left-right-trade",
    scene: "groove",
    beams: layer({ look: "cross", action: "alternating", intensity: 1 }),
    spots: layer({
      slice: "left",
      look: "audience",
      intensity: 0.6,
      colorRole: "accent",
    }),
    washes: layer({
      slice: "right",
      look: "floor",
      action: "alternating",
      intensity: 0.74,
      colorRole: "wash",
    }),
    barsOn: true,
    barPattern: "chase",
    barIntensity: 0.72,
    moveBeats: 4,
    barBeats: 2,
    amplitude: 0.18,
    spread: "left-right",
    transition: "snap",
  }),
  look({
    name: "wave-lattice",
    scene: "groove",
    beams: layer({ look: "fan", action: "tilt-wave", intensity: 0.92 }),
    spots: layer({ look: "center", intensity: 0.5, colorRole: "accent" }),
    washes: layer({ look: "floor", intensity: 0.68, colorRole: "wash" }),
    barsOn: true,
    barPattern: "chase",
    barIntensity: 0.7,
    moveBeats: 8,
    barBeats: 4,
    amplitude: 0.2,
    spread: "linear",
  }),
  look({
    name: "fan-sweep",
    scene: "groove",
    beams: layer({ look: "fan", action: "sweep", intensity: 0.9 }),
    spots: offLayer("fan"),
    washes: layer({ look: "audience", intensity: 0.66, colorRole: "wash" }),
    barsOn: true,
    barPattern: "color-chase",
    barIntensity: 0.68,
    moveBeats: 8,
    barBeats: 4,
    amplitude: 0.2,
    spread: "wings2",
  }),
];

const BREAK_LOOKS: RigLook[] = [
  look({
    name: "parked",
    scene: "break",
    beams: layer({
      slice: "even",
      look: "aerial",
      action: "hold",
      intensity: 0.5,
    }),
    spots: layer({ look: "center", intensity: 0.78, colorRole: "amber" }),
    washes: layer({ look: "floor", intensity: 0.6, colorRole: "wash" }),
    barsOn: true,
    barPattern: "wash",
    barIntensity: 0.5,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.12,
  }),
  look({
    name: "one-side",
    scene: "break",
    beams: layer({
      slice: "left",
      look: "fan",
      action: "alternating",
      intensity: 0.62,
    }),
    spots: layer({
      slice: "right",
      look: "audience",
      intensity: 0.7,
      colorRole: "amber",
    }),
    washes: layer({ look: "floor", intensity: 0.55, colorRole: "wash" }),
    barsOn: true,
    barPattern: "wash",
    barIntensity: 0.46,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.13,
    spread: "left-right",
  }),
  look({
    name: "slow-circle",
    scene: "break",
    beams: layer({
      slice: "odd",
      look: "center",
      action: "circle",
      intensity: 0.58,
    }),
    spots: layer({ look: "audience", intensity: 0.72, colorRole: "amber" }),
    washes: layer({ look: "floor", intensity: 0.58, colorRole: "wash" }),
    barsOn: true,
    barPattern: "color-chase",
    barIntensity: 0.48,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.14,
    spread: "wings2",
  }),
  look({
    name: "amber-spots",
    scene: "break",
    beams: layer({
      slice: "even",
      look: "aerial",
      action: "hold",
      intensity: 0.4,
    }),
    spots: layer({ look: "floor", intensity: 0.84, colorRole: "amber" }),
    washes: layer({ look: "audience", intensity: 0.52, colorRole: "amber" }),
    barsOn: true,
    barPattern: "wash",
    barIntensity: 0.44,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.12,
  }),
];

const DROP_LOOKS: RigLook[] = [
  look({
    name: "wide-open",
    scene: "drop",
    beams: layer({ look: "fan", action: "alternating", intensity: 1 }),
    spots: layer({ look: "fan", intensity: 0.88, colorRole: "accent" }),
    washes: layer({ look: "floor", intensity: 0.9, colorRole: "wash" }),
    lasers: layer({ look: "fan", intensity: 0.92, colorRole: "accent" }),
    barsOn: true,
    barPattern: "alternating",
    barIntensity: 0.86,
    moveBeats: 4,
    barBeats: 2,
    amplitude: 0.22,
    strobeHz: 8,
    spread: "odd-even",
    transition: "snap",
  }),
  look({
    name: "crossfire",
    scene: "drop",
    beams: layer({ look: "cross", action: "chase", intensity: 1 }),
    spots: layer({ look: "cross", intensity: 0.84, colorRole: "white" }),
    washes: layer({ look: "audience", intensity: 0.86, colorRole: "wash" }),
    lasers: layer({ look: "cross", intensity: 0.9, colorRole: "primary" }),
    barsOn: true,
    barPattern: "chase",
    barIntensity: 0.84,
    moveBeats: 2,
    barBeats: 1,
    amplitude: 0.22,
    strobeHz: 6,
    spread: "wings2",
    transition: "snap",
  }),
  look({
    name: "crowd-scan",
    scene: "drop",
    beams: layer({ look: "audience", action: "alternating", intensity: 1 }),
    spots: layer({ look: "audience", intensity: 0.9, colorRole: "white" }),
    washes: layer({ look: "audience", intensity: 0.88, colorRole: "wash" }),
    lasers: layer({ look: "fan", intensity: 0.86, colorRole: "accent" }),
    barsOn: true,
    barPattern: "color-chase",
    barIntensity: 0.82,
    moveBeats: 4,
    barBeats: 2,
    amplitude: 0.2,
    strobeHz: 4,
    spread: "left-right",
    transition: "pwm",
  }),
  look({
    name: "tunnel",
    scene: "drop",
    beams: layer({ look: "tunnel", action: "chase", intensity: 1 }),
    spots: layer({ look: "center", intensity: 0.8, colorRole: "accent" }),
    washes: layer({
      look: "floor",
      intensity: 0.84,
      colorRole: "wash",
    }),
    lasers: layer({ look: "tunnel", intensity: 0.88, colorRole: "primary" }),
    barsOn: true,
    barPattern: "chase",
    barIntensity: 0.8,
    moveBeats: 2,
    barBeats: 1,
    amplitude: 0.2,
    strobeHz: 8,
    spread: "linear",
    transition: "snap",
  }),
  look({
    name: "wings-out",
    scene: "drop",
    beams: layer({ look: "fan", action: "chase", intensity: 1 }),
    spots: layer({ look: "fan", intensity: 0.82, colorRole: "white" }),
    washes: layer({ look: "floor", intensity: 0.88, colorRole: "wash" }),
    lasers: layer({ look: "fan", intensity: 0.9, colorRole: "accent" }),
    barsOn: true,
    barPattern: "alternating",
    barIntensity: 0.84,
    moveBeats: 4,
    barBeats: 2,
    amplitude: 0.22,
    strobeHz: 6,
    spread: "wings2",
    transition: "snap",
  }),
];

const OUTRO_LOOKS: RigLook[] = [
  look({
    name: "fade-veil",
    scene: "sparse",
    beams: layer({
      slice: "even",
      look: "aerial",
      action: "tilt-wave",
      intensity: 0.55,
    }),
    spots: offLayer("center"),
    washes: layer({ look: "floor", intensity: 0.58, colorRole: "wash" }),
    barsOn: true,
    barPattern: "wash",
    barIntensity: 0.4,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.12,
  }),
  look({
    name: "last-sidelight",
    scene: "sparse",
    beams: layer({
      slice: "left",
      look: "aerial",
      action: "hold",
      intensity: 0.48,
    }),
    spots: offLayer("center"),
    washes: layer({
      slice: "right",
      look: "floor",
      action: "wave",
      intensity: 0.6,
      colorRole: "wash",
    }),
    barsOn: true,
    barPattern: "wash",
    barIntensity: 0.38,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.12,
    spread: "left-right",
  }),
];

const FAKE_DROP_LOOKS: RigLook[] = [
  look({
    name: "false-hit",
    scene: "drop",
    beams: offLayer("fan"),
    spots: layer({ look: "center", intensity: 0.55, colorRole: "amber" }),
    washes: layer({ look: "floor", intensity: 0.5, colorRole: "wash" }),
    barsOn: true,
    barPattern: "wash",
    barIntensity: 0.42,
    moveBeats: 8,
    barBeats: 8,
    amplitude: 0.12,
  }),
];

export function looksForSection(
  kind: SongSection["kind"],
  feel: PhraseFeel,
): RigLook[] {
  if (kind === "build-up") {
    return [];
  }
  if (kind === "fake-drop") {
    return FAKE_DROP_LOOKS;
  }
  if (kind === "drop") {
    return DROP_LOOKS;
  }
  if (kind === "intro") {
    return INTRO_LOOKS;
  }
  if (kind === "outro") {
    return OUTRO_LOOKS;
  }
  if (kind === "break" || kind === "melodic") {
    return BREAK_LOOKS;
  }
  if (kind === "verse" || feel.vocal > 0.32) {
    return VERSE_LOOKS;
  }
  return GROOVE_LOOKS;
}

export function buildupLook(stage: 0 | 1 | 2 | 3, style: ShowStyle): RigLook {
  const aerial = stage === 0;
  const spotsOn = stage >= 1;
  const moveBeats = stage === 0 ? 8 : stage === 1 ? 4 : 2;
  const barBeats = stage === 0 ? 8 : stage === 1 ? 4 : stage === 2 ? 2 : 1;
  const beamLook =
    aerial ? "aerial" : stage === 1 ? "aerial" : stage === 2 ? "fan" : "cross";
  const action =
    stage === 0
      ? "tilt-wave"
      : stage === 1
        ? style === "sides"
          ? "alternating"
          : "sweep"
        : stage === 2
          ? "alternating"
          : "chase";
  const spread: PhaserSpread =
    style === "punch"
      ? "odd-even"
      : style === "sides"
        ? "left-right"
        : style === "hypnotic"
          ? "wings2"
          : "linear";

  return look({
    name: `build-${stage}`,
    scene: "build",
    beams: layer({
      slice: stage === 0 ? "even" : "all",
      look: beamLook,
      action,
      intensity: 0.7 + stage * 0.1,
    }),
    spots: spotsOn
      ? layer({
          look: stage >= 3 ? "audience" : "center",
          intensity: 0.55 + stage * 0.1,
          colorRole: stage >= 2 ? "white" : "amber",
        })
      : offLayer("center"),
    washes: layer({
      look: stage >= 2 ? "audience" : "floor",
      intensity: 0.62 + stage * 0.08,
      colorRole: "wash",
    }),
    barsOn: stage >= 1,
    barPattern: stage === 0 ? "wash" : stage === 1 ? "chase" : "color-chase",
    barIntensity: 0.45 + stage * 0.12,
    moveBeats,
    barBeats,
    amplitude: 0.14 + stage * 0.04,
    strobeHz: stage >= 3 ? 4 : 0,
    spread,
    transition: stage >= 2 ? "snap" : "sine",
  });
}

export function styleSpread(style: ShowStyle): PhaserSpread {
  switch (style) {
    case "hypnotic":
      return "wings2";
    case "punch":
      return "odd-even";
    case "sides":
      return "left-right";
    case "tight":
      return "odd-even";
    case "wide":
      return "linear";
  }
}
