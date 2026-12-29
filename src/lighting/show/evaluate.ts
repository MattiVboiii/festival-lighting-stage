import { clamp, clamp01, type Rgb } from "@/core/math";
import { lastBeatIndex } from "@/lighting/show/beatSync";
import { applyMusicalPerformance } from "@/lighting/show/musicalFeel";
import {
  beatPhaserLevel,
  spreadPhase,
  type PhaserSpread,
  type PhaserTransition,
} from "@/lighting/show/phaser";
import {
  aimForPositionLook,
  lookFromPhase,
  type PositionLook,
} from "@/lighting/show/positions";
import type {
  GeneratedLightingShow,
  LightingEffect,
  ShowGenerationSettings,
} from "@/lighting/show/types";
import type { Fixture, FixtureState } from "@/lighting/types";

export interface EvaluatedFixtureState extends FixtureState {
  fixtureId: string;
}

function mixColor(a: Rgb, b: Rgb, t: number): Rgb {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

function envelope(effect: LightingEffect, timeSeconds: number): number {
  const local = timeSeconds - effect.startSeconds;
  if (local < 0 || local > effect.durationSeconds) {
    return 0;
  }
  const fadeIn = Math.max(0.001, effect.fadeInSeconds);
  const fadeOut = Math.max(0.001, effect.fadeOutSeconds);
  const attack = clamp01(local / fadeIn);
  const release = clamp01((effect.durationSeconds - local) / fadeOut);
  return Math.min(attack, release);
}

function fixtureOrder(fixtures: Fixture[], fixtureIds: string[]): Fixture[] {
  const selected = new Set(fixtureIds);
  return fixtures
    .filter((fixture) => selected.has(fixture.id))
    .sort((a, b) => a.position.x - b.position.x || a.position.z - b.position.z);
}

function restingState(): FixtureState {
  return {
    pan: 0,
    tilt: 18,
    dimmer: 0,
    color: { r: 0, g: 0, b: 0 },
    zoom: 0.35,
    focus: 0.5,
    strobe: 0,
    gobo: 0,
  };
}

function applyEffect(
  state: FixtureState,
  fixture: Fixture,
  ordered: Fixture[],
  effect: LightingEffect,
  timeSeconds: number,
  weight: number,
  settings: ShowGenerationSettings,
  show: GeneratedLightingShow,
): FixtureState {
  const index = Math.max(
    0,
    ordered.findIndex((entry) => entry.id === fixture.id),
  );
  const count = Math.max(1, ordered.length);
  const t = (timeSeconds - effect.startSeconds) * effect.speed;
  const intensity = clamp01(effect.intensity * weight * settings.intensity);
  const movement = settings.movementScale * clamp01(effect.amplitude ?? 1);
  const beatTimes = show.beatTimes ?? [];
  const beatIndex = lastBeatIndex(beatTimes, timeSeconds);
  const bpm = show.bpm && show.bpm > 0 ? show.bpm : 120;
  const spread: PhaserSpread = effect.spread ?? "linear";
  const transition: PhaserTransition = effect.transition ?? "sine";
  const spreadOffset = spreadPhase(spread, index, count);
  const beatPeriod = bpm > 0 ? 60 / bpm : 0.5;
  const beatOrigin =
    beatIndex >= 0 ? (beatTimes[beatIndex] ?? timeSeconds) : timeSeconds;
  const phaserLevel = beatPhaserLevel({
    beatIndex: Math.max(0, beatIndex),
    timeSinceBeat: Math.max(0, timeSeconds - beatOrigin),
    beatPeriodSeconds: beatPeriod,
    widthBeats: effect.beatWidth ?? 4,
    spreadOffset,
    transition,
  });
  const next = { ...state, color: { ...state.color } };
  const blendAim = (pan: number, tilt: number) => {
    next.pan = state.pan + (pan - state.pan) * weight;
    next.tilt = state.tilt + (tilt - state.tilt) * weight;
  };
  const holdLook = (look: PositionLook) => {
    const aim = aimForPositionLook(look, fixture, index, count, movement);
    blendAim(aim.pan, aim.tilt);
    next.dimmer = Math.max(next.dimmer, intensity);
    next.color = mixColor(next.color, effect.color, 0.85);
  };
  const offsetAim = (panDelta: number, tiltDelta: number) => {
    next.pan = state.pan + panDelta * weight;
    next.tilt = Math.max(0, Math.min(90, state.tilt + tiltDelta * weight));
  };

  switch (effect.type) {
    case "blackout":
      next.dimmer = 0;
      next.strobe = 0;
      return next;
    case "position":
      holdLook(lookFromPhase(effect.phase));
      return next;
    case "circle": {
      const angle =
        t * Math.PI * 2 +
        effect.phase * Math.PI * 2 +
        (index / count) * Math.PI * 2 * effect.direction;
      const size = 18 * movement;
      offsetAim(Math.sin(angle) * size, Math.cos(angle) * size * 0.62);
      next.dimmer = Math.max(next.dimmer, intensity);
      next.color = mixColor(next.color, effect.color, 0.7);
      return next;
    }
    case "sweep": {
      const travel = Math.sin(
        t * Math.PI * 2 + spreadOffset * Math.PI * 2 * effect.direction,
      );
      offsetAim(
        travel * 24 * movement,
        Math.sin(t * Math.PI * 2) * 10 * movement,
      );
      next.dimmer = Math.max(next.dimmer, intensity);
      next.color = mixColor(next.color, effect.color, 0.7);
      return next;
    }
    case "fan":
      holdLook("fan");
      return next;
    case "wave":
    case "tilt-wave": {
      const wave = Math.sin(
        t * Math.PI * 2 + spreadOffset * Math.PI * 2 * effect.direction,
      );
      offsetAim(
        effect.type === "wave" ? wave * 16 * movement : 0,
        wave * 12 * movement,
      );
      next.dimmer = Math.max(next.dimmer, intensity);
      next.color = mixColor(next.color, effect.color, 0.65);
      return next;
    }
    case "chase":
    case "color-chase": {
      const step =
        beatIndex >= 0
          ? beatIndex + Math.floor(effect.phase * count) * effect.direction
          : Math.floor(t + effect.phase * count);
      const active = ((step % count) + count) % count;
      const on = active === index;
      const chaseLevel = 0.08 + phaserLevel * 0.92;
      next.dimmer = on
        ? Math.max(next.dimmer, intensity * chaseLevel)
        : intensity * 0.08;
      next.color =
        effect.type === "color-chase"
          ? mixColor(effect.color, effect.secondaryColor, spreadOffset)
          : effect.color;
      return next;
    }
    case "alternating": {
      const on =
        beatIndex >= 0
          ? (beatIndex + Math.floor(spreadOffset * 2)) % 2 === 0
            ? index % 2 === 0
            : index % 2 === 1
          : (Math.floor(t) + index) % 2 === 0;
      next.dimmer = on
        ? Math.max(next.dimmer, intensity * (0.2 + phaserLevel * 0.8))
        : intensity * 0.08;
      next.color = on ? effect.color : effect.secondaryColor;
      return next;
    }
    case "random":
      holdLook("center");
      return next;
    case "strobe-burst": {
      const amount = clamp01(settings.strobeAmount);
      if (amount < 0.02) {
        return next;
      }
      const sixteenth = beatPeriod / 4;
      const open =
        beatTimes.length > 0
          ? Math.floor(
              Math.max(0, timeSeconds - beatOrigin) /
                Math.max(0.001, sixteenth),
            ) %
              2 ===
            0
          : Math.sin(t * Math.PI * 2 * 4) > 0;
      next.strobe = Math.max(next.strobe, amount);
      if (!open) {
        next.dimmer = amount >= 0.55 ? 0 : next.dimmer * (1 - amount);
        return next;
      }
      next.dimmer = Math.max(next.dimmer, intensity * amount);
      if (fixture.type === "strobe") {
        next.color = { r: 1, g: 1, b: 1 };
      } else if (state.color.r + state.color.g + state.color.b < 0.04) {
        next.color = mixColor(next.color, effect.color, 0.45);
      }
      return next;
    }
    case "pulse":
    case "impact": {
      const local = timeSeconds - effect.startSeconds;
      const hit = Math.exp(-local * (effect.type === "impact" ? 14 : 6));
      if (state.dimmer > 0.12) {
        next.dimmer = Math.max(next.dimmer, intensity * hit);
      }
      if (state.color.r + state.color.g + state.color.b < 0.04) {
        next.color = mixColor(next.color, effect.color, 0.9);
      }
      return next;
    }
    case "blinder-hit": {
      const local = timeSeconds - effect.startSeconds;
      const hit = Math.exp(-local * 8);
      next.dimmer = Math.max(next.dimmer, intensity * hit);
      next.color = { r: 1, g: 0.86, b: 0.55 };
      return next;
    }
    case "wash": {
      next.dimmer = Math.max(next.dimmer, intensity * 0.85);
      next.zoom = 0.8;
      next.color = mixColor(
        effect.color,
        effect.secondaryColor,
        0.35 + 0.2 * Math.sin(t),
      );
      return next;
    }
    default:
      return next;
  }
}

export function evaluateShowAtTime(
  show: GeneratedLightingShow,
  fixtures: readonly Fixture[],
  timeSeconds: number,
  settings: ShowGenerationSettings = show.settings,
): Record<string, FixtureState> {
  const drivenIds = new Set<string>();
  for (const effect of show.effects) {
    for (const fixtureId of effect.fixtureIds) {
      drivenIds.add(fixtureId);
    }
  }

  const states: Record<string, FixtureState> = {};
  for (const fixture of fixtures) {
    states[fixture.id] = drivenIds.has(fixture.id)
      ? restingState()
      : {
          ...fixture.state,
          color: { ...fixture.state.color },
        };
  }

  const time = clamp(timeSeconds, 0, Math.max(show.durationSeconds, 0));
  const applyActive = (effect: LightingEffect) => {
    const weight = envelope(effect, time);
    if (weight <= 0) {
      return;
    }
    const ordered = fixtureOrder([...fixtures], effect.fixtureIds);
    for (const fixture of ordered) {
      const current = states[fixture.id] ?? restingState();
      states[fixture.id] = applyEffect(
        current,
        fixture,
        ordered,
        effect,
        time,
        weight,
        settings,
        show,
      );
    }
  };
  for (const effect of show.effects) {
    if (effect.type !== "blackout" && effect.type !== "strobe-burst") {
      applyActive(effect);
    }
  }
  for (const effect of show.effects) {
    if (effect.type === "strobe-burst") {
      applyActive(effect);
    }
  }
  for (const effect of show.effects) {
    if (effect.type === "blackout") {
      applyActive(effect);
    }
  }

  applyMusicalPerformance(states, fixtures, show, time, drivenIds);

  for (const fixture of fixtures) {
    const state = states[fixture.id];
    if (!state) {
      continue;
    }
    if (fixture.type === "moving-head-spot") {
      state.pan = fixture.state.pan;
      state.tilt = fixture.state.tilt;
    }
    state.dimmer = clamp01(state.dimmer);
    state.strobe = clamp01(state.strobe);
    state.color = {
      r: clamp01(state.color.r),
      g: clamp01(state.color.g),
      b: clamp01(state.color.b),
    };
  }

  return states;
}
