import { clamp, clamp01, type Rgb } from "@/core/math";
import {
  beatEnvelope,
  lastBeatIndex,
  sampleShowCurve,
  sectionFeelAt,
} from "@/lighting/show/beatSync";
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
  const phase = effect.phase + (index / count) * Math.PI * 2 * effect.direction;
  const intensity = clamp01(effect.intensity * weight * settings.intensity);
  const movement = settings.movementScale;
  const beatTimes = show.beatTimes ?? [];
  const beatIndex = lastBeatIndex(beatTimes, timeSeconds);
  const bpm = show.bpm && show.bpm > 0 ? show.bpm : 120;
  const next = { ...state, color: { ...state.color } };
  const blendAim = (pan: number, tilt: number) => {
    next.pan = state.pan + (pan - state.pan) * weight;
    next.tilt = state.tilt + (tilt - state.tilt) * weight;
  };

  switch (effect.type) {
    case "blackout":
      next.dimmer = 0;
      next.strobe = 0;
      return next;
    case "circle": {
      const angle = t * Math.PI * 2 + phase;
      blendAim(
        Math.sin(angle) * 55 * movement,
        28 + Math.cos(angle) * 22 * movement,
      );
      next.dimmer = Math.max(next.dimmer, intensity);
      next.color = mixColor(next.color, effect.color, 0.85);
      return next;
    }
    case "sweep": {
      const travel = Math.sin(
        t * Math.PI * 2 + (index / count) * Math.PI * effect.direction,
      );
      blendAim(
        travel * 70 * movement,
        24 + Math.sin(t * Math.PI) * 12 * movement,
      );
      next.dimmer = Math.max(next.dimmer, intensity);
      next.color = mixColor(next.color, effect.color, 0.8);
      return next;
    }
    case "fan": {
      const spread = (index / Math.max(1, count - 1) - 0.5) * 2;
      blendAim(
        spread * 60 * movement + Math.sin(t) * 8,
        20 + Math.abs(spread) * 18,
      );
      next.dimmer = Math.max(next.dimmer, intensity);
      next.color = mixColor(next.color, effect.color, 0.8);
      return next;
    }
    case "wave":
    case "tilt-wave": {
      const wave = Math.sin(
        t * Math.PI * 2 + fixture.position.x * 0.25 + phase,
      );
      blendAim(
        effect.type === "wave" ? wave * 40 * movement : state.pan,
        26 + wave * 24 * movement,
      );
      next.dimmer = Math.max(
        next.dimmer,
        intensity * (0.55 + 0.45 * (wave * 0.5 + 0.5)),
      );
      next.color = mixColor(next.color, effect.color, 0.75);
      return next;
    }
    case "chase":
    case "color-chase": {
      const step =
        beatIndex >= 0
          ? Math.floor(beatIndex / 2) +
            Math.floor(effect.phase * count) * effect.direction
          : Math.floor(t + effect.phase * count);
      const active = ((step % count) + count) % count;
      const on = active === index;
      next.dimmer = Math.max(next.dimmer, on ? intensity : intensity * 0.08);
      next.color =
        effect.type === "color-chase"
          ? mixColor(effect.color, effect.secondaryColor, index / count)
          : effect.color;
      return next;
    }
    case "alternating": {
      const on =
        beatIndex >= 0
          ? (Math.floor(beatIndex / 2) + index) % 2 === 0
          : (Math.floor(t) + index) % 2 === 0;
      next.dimmer = Math.max(next.dimmer, on ? intensity : 0.04);
      next.color = on ? effect.color : effect.secondaryColor;
      blendAim((index % 2 === 0 ? -1 : 1) * 25 * movement, state.tilt);
      return next;
    }
    case "random": {
      const flicker = Math.abs(
        Math.sin((index + 1) * 12.9898 + Math.floor(t * 6) * 78.233),
      );
      next.dimmer = Math.max(next.dimmer, intensity * flicker);
      blendAim((flicker * 2 - 1) * 40 * movement, 18 + flicker * 30 * movement);
      next.color = mixColor(effect.color, effect.secondaryColor, flicker);
      return next;
    }
    case "strobe-burst": {
      const subdivision = (bpm / 60) * 4;
      const gate =
        beatTimes.length > 0
          ? Math.floor(
              (timeSeconds - (beatTimes[Math.max(0, beatIndex)] ?? 0)) *
                subdivision *
                2,
            ) %
              2 ===
            0
            ? 1
            : 0
          : Math.sin(t * Math.PI * 2 * 8) > 0
            ? 1
            : 0;
      next.dimmer = Math.max(
        next.dimmer,
        intensity * gate * settings.strobeAmount,
      );
      next.strobe = Math.max(next.strobe, settings.strobeAmount);
      next.color = { r: 1, g: 1, b: 1 };
      return next;
    }
    case "pulse":
    case "impact": {
      const local = timeSeconds - effect.startSeconds;
      const hit = Math.exp(-local * (effect.type === "impact" ? 14 : 6));
      next.dimmer = Math.max(next.dimmer, intensity * hit);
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
      blendAim(Math.sin(t * 0.6 + phase) * 18 * movement, 38);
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
  for (const effect of show.effects) {
    const weight = envelope(effect, time);
    if (weight <= 0) {
      continue;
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
  }

  applyMusicalFeel(states, fixtures, show, time, drivenIds);

  for (const fixture of fixtures) {
    const state = states[fixture.id];
    if (!state) {
      continue;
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

function pulseScaleForType(type: Fixture["type"]): number {
  switch (type) {
    case "led-bar":
    case "led-strip":
      return 1;
    case "moving-head-beam":
    case "laser":
      return 0.92;
    case "strobe":
      return 0.7;
    case "blinder":
      return 0.55;
    case "moving-head-spot":
      return 0.72;
    case "moving-head-wash":
      return 0.48;
  }
}

function applyMusicalFeel(
  states: Record<string, FixtureState>,
  fixtures: readonly Fixture[],
  show: GeneratedLightingShow,
  timeSeconds: number,
  drivenIds: ReadonlySet<string>,
): void {
  const beatTimes = show.beatTimes ?? [];
  if (beatTimes.length === 0) {
    return;
  }

  const feel = sectionFeelAt(show.sectionFeels, timeSeconds);
  const pulseAmount = feel?.pulseAmount ?? 0.5;
  const energyFollow = feel?.energyFollow ?? 0.45;
  const bpm = show.bpm && show.bpm > 0 ? show.bpm : 120;
  const pulse = beatEnvelope(beatTimes, timeSeconds, bpm);
  const energy = sampleShowCurve(show.energy, timeSeconds);
  const low = sampleShowCurve(show.lowEnergy, timeSeconds);

  for (const fixture of fixtures) {
    const state = states[fixture.id];
    if (!state || state.dimmer <= 0.015 || !drivenIds.has(fixture.id)) {
      continue;
    }
    const typePulse = pulseAmount * pulseScaleForType(fixture.type);
    const beatMod = 1 - typePulse + typePulse * (0.18 + 0.82 * pulse);
    const energyMod =
      1 - energyFollow * 0.42 + energyFollow * 0.42 * (0.35 + energy * 0.65);
    const lowBoost =
      fixture.type === "moving-head-beam" ||
      fixture.type === "laser" ||
      fixture.type === "blinder" ||
      fixture.type === "led-bar" ||
      fixture.type === "led-strip"
        ? 0.88 + low * 0.22
        : 1;
    state.dimmer = clamp01(state.dimmer * beatMod * energyMod * lowBoost);
  }
}
