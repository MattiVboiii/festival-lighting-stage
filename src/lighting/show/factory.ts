import { createId } from "@/core/ids";
import { rgb, type Rgb } from "@/core/math";
import {
  assignShowFixtureGroups,
  fixturesForRole,
} from "@/lighting/show/assignGroups";
import { pickIndex } from "@/lighting/show/rng";
import type {
  LightingEffect,
  LightingEffectType,
  ShowGenerationSettings,
  ShowGroupRole,
} from "@/lighting/show/types";

export const SHOW_PALETTES: Rgb[][] = [
  [rgb(0.2, 0.55, 1), rgb(0.95, 0.25, 0.55), rgb(1, 0.82, 0.3)],
  [rgb(0.15, 0.9, 0.75), rgb(0.55, 0.25, 1), rgb(1, 0.4, 0.2)],
  [rgb(1, 0.2, 0.25), rgb(1, 0.75, 0.15), rgb(0.3, 0.45, 1)],
  [rgb(0.85, 0.9, 1), rgb(0.35, 0.7, 1), rgb(0.9, 0.4, 0.85)],
];

export function colorAt(
  rng: () => number,
  variance: number,
): { color: Rgb; secondary: Rgb } {
  const palette = SHOW_PALETTES[pickIndex(rng, SHOW_PALETTES.length)] ??
    SHOW_PALETTES[0] ?? [rgb(1, 1, 1)];
  const color = palette[pickIndex(rng, palette.length)] ?? rgb(1, 1, 1);
  const secondary = palette[pickIndex(rng, palette.length)] ?? rgb(1, 0.8, 0.4);
  if (variance < 0.2) {
    return { color: palette[0] ?? color, secondary: palette[1] ?? secondary };
  }
  return { color, secondary };
}

export function makeEffect(
  rng: () => number,
  type: LightingEffectType,
  startSeconds: number,
  durationSeconds: number,
  fixtureIds: string[],
  groupIds: string[],
  settings: ShowGenerationSettings,
  extras: Partial<LightingEffect> = {},
): LightingEffect | null {
  if (fixtureIds.length === 0 || durationSeconds <= 0.02) {
    return null;
  }
  const colors = colorAt(rng, settings.colorVariance);
  return {
    id: createId("fxe"),
    name: extras.name ?? type,
    type,
    startSeconds,
    durationSeconds,
    intensity: extras.intensity ?? 0.75,
    speed: extras.speed ?? 0.6,
    direction: extras.direction ?? (rng() > 0.5 ? 1 : -1),
    color: extras.color ?? colors.color,
    secondaryColor: extras.secondaryColor ?? colors.secondary,
    phase: extras.phase ?? rng(),
    fixtureIds,
    groupIds,
    fadeInSeconds: extras.fadeInSeconds ?? 0.08,
    fadeOutSeconds: extras.fadeOutSeconds ?? 0.12,
  };
}

export function ids(
  assignments: ReturnType<typeof assignShowFixtureGroups>,
  roles: ShowGroupRole[],
): string[] {
  return [
    ...new Set(roles.flatMap((role) => fixturesForRole(assignments, role))),
  ];
}

export function groupIds(
  assignments: ReturnType<typeof assignShowFixtureGroups>,
  roles: ShowGroupRole[],
): string[] {
  return assignments
    .filter((entry) => roles.includes(entry.role) && entry.groupId)
    .flatMap((entry) => (entry.groupId ? [entry.groupId] : []));
}

export function sectionColors(palette: Rgb[]): { color: Rgb; secondary: Rgb } {
  return {
    color: palette[0] ?? rgb(1, 1, 1),
    secondary: palette[1] ?? rgb(1, 0.8, 0.4),
  };
}
