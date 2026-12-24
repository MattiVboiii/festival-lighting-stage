import { clamp, clamp01, type Rgb } from "@/core/math";
import type { GeneratedLightingShow, LightingEffect, ShowGenerationSettings } from "@/lighting/show/types";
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
): FixtureState {
  const index = Math.max(0, ordered.findIndex((entry) => entry.id === fixture.id));
  const count = Math.max(1, ordered.length);
  const t = (timeSeconds - effect.startSeconds) * effect.speed;
  const phase = effect.phase + (index / count) * Math.PI * 2 * effect.direction;
  const intensity = clamp01(effect.intensity * weight * settings.intensity);
  const movement = settings.movementScale;
  const next = { ...state, color: { ...state.color } };

  switch (effect.type) {
    case "blackout":
      next.dimmer = 0;
      next.strobe = 0;
      return next;
    case "circle": {
      const angle = t * Math.PI * 2 + phase;
      next.pan = Math.sin(angle) * 55 * movement;
      next.tilt = 28 + Math.cos(angle) * 22 * movement;
      next.dimmer = Math.max(next.dimmer, intensity);
      next.color = mixColor(next.color, effect.color, 0.85);
      return next;
    }
    case "sweep": {
      const travel = ((t * effect.direction + index / count) % 1 + 1) % 1;
      next.pan = (travel * 2 - 1) * 70 * movement;
      next.tilt = 24 + Math.sin(t * Math.PI) * 12 * movement;
      next.dimmer = Math.max(next.dimmer, intensity);
      next.color = mixColor(next.color, effect.color, 0.8);
      return next;
    }
    case "fan": {
      const spread = (index / Math.max(1, count - 1) - 0.5) * 2;
      next.pan = spread * 60 * movement + Math.sin(t) * 8;
      next.tilt = 20 + Math.abs(spread) * 18;
      next.dimmer = Math.max(next.dimmer, intensity);
      next.color = mixColor(next.color, effect.color, 0.8);
      return next;
    }
    case "wave":
    case "tilt-wave": {
      const wave = Math.sin(t * Math.PI * 2 + fixture.position.x * 0.25 + phase);
      next.pan = effect.type === "wave" ? wave * 40 * movement : next.pan;
      next.tilt = 26 + wave * 24 * movement;
      next.dimmer = Math.max(next.dimmer, intensity * (0.55 + 0.45 * (wave * 0.5 + 0.5)));
      next.color = mixColor(next.color, effect.color, 0.75);
      return next;
    }
    case "chase":
    case "color-chase": {
      const active = Math.floor(((t + effect.phase) * count) % count);
      const on = active === index;
      next.dimmer = Math.max(next.dimmer, on ? intensity : intensity * 0.08);
      next.color =
        effect.type === "color-chase"
          ? mixColor(effect.color, effect.secondaryColor, index / count)
          : effect.color;
      return next;
    }
    case "alternating": {
      const on = (Math.floor(t * 2) + index) % 2 === 0;
      next.dimmer = Math.max(next.dimmer, on ? intensity : 0.04);
      next.color = on ? effect.color : effect.secondaryColor;
      next.pan = (index % 2 === 0 ? -1 : 1) * 25 * movement;
      return next;
    }
    case "random": {
      const flicker = Math.abs(Math.sin((index + 1) * 12.9898 + Math.floor(t * 6) * 78.233));
      next.dimmer = Math.max(next.dimmer, intensity * flicker);
      next.pan = (flicker * 2 - 1) * 40 * movement;
      next.tilt = 18 + flicker * 30 * movement;
      next.color = mixColor(effect.color, effect.secondaryColor, flicker);
      return next;
    }
    case "strobe-burst": {
      const gate = Math.sin(t * Math.PI * 2 * 8) > 0 ? 1 : 0;
      next.dimmer = Math.max(next.dimmer, intensity * gate * settings.strobeAmount);
      next.strobe = Math.max(next.strobe, settings.strobeAmount);
      next.color = { r: 1, g: 1, b: 1 };
      return next;
    }
    case "pulse":
    case "impact": {
      const local = timeSeconds - effect.startSeconds;
      const hit = Math.exp(-local * (effect.type === "impact" ? 14 : 6));
      next.dimmer = Math.max(next.dimmer, intensity * hit);
      next.color = mixColor(next.color, effect.color, 0.9);
      if (effect.type === "impact") {
        next.tilt = 16;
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
      next.tilt = 38;
      next.zoom = 0.8;
      next.color = mixColor(effect.color, effect.secondaryColor, 0.35 + 0.2 * Math.sin(t));
      next.pan = Math.sin(t * 0.6 + phase) * 18 * movement;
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
  const states: Record<string, FixtureState> = {};
  for (const fixture of fixtures) {
    states[fixture.id] = restingState();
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
      states[fixture.id] = applyEffect(current, fixture, ordered, effect, time, weight, settings);
    }
  }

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
