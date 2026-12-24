import { createId, nowIso } from "@/core/ids";
import { rgb, type Rgb } from "@/core/math";
import type { AudioAnalysis, SongSection } from "@/audio/types";
import { assignShowFixtureGroups, fixturesForRole } from "@/lighting/show/assignGroups";
import { createSeededRng, pickIndex } from "@/lighting/show/rng";
import {
  SHOW_SCHEMA_VERSION,
  type GeneratedLightingShow,
  type LightingEffect,
  type LightingEffectType,
  type ShowGenerationSettings,
  type ShowGroupRole,
} from "@/lighting/show/types";
import type { Fixture, FixtureGroup } from "@/lighting/types";
import type { LightingCue } from "@/core/project/types";

const PALETTES: Rgb[][] = [
  [rgb(0.2, 0.55, 1), rgb(0.95, 0.25, 0.55), rgb(1, 0.82, 0.3)],
  [rgb(0.15, 0.9, 0.75), rgb(0.55, 0.25, 1), rgb(1, 0.4, 0.2)],
  [rgb(1, 0.2, 0.25), rgb(1, 0.75, 0.15), rgb(0.3, 0.45, 1)],
  [rgb(0.85, 0.9, 1), rgb(0.35, 0.7, 1), rgb(0.9, 0.4, 0.85)],
];

function colorAt(rng: () => number, variance: number): { color: Rgb; secondary: Rgb } {
  const palette = PALETTES[pickIndex(rng, PALETTES.length)] ?? PALETTES[0] ?? [rgb(1, 1, 1)];
  const color = palette[pickIndex(rng, palette.length)] ?? rgb(1, 1, 1);
  const secondary = palette[pickIndex(rng, palette.length)] ?? rgb(1, 0.8, 0.4);
  if (variance < 0.2) {
    return { color: palette[0] ?? color, secondary: palette[1] ?? secondary };
  }
  return { color, secondary };
}

function makeEffect(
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

function ids(assignments: ReturnType<typeof assignShowFixtureGroups>, roles: ShowGroupRole[]): string[] {
  return [...new Set(roles.flatMap((role) => fixturesForRole(assignments, role)))];
}

function groupIds(assignments: ReturnType<typeof assignShowFixtureGroups>, roles: ShowGroupRole[]): string[] {
  return assignments
    .filter((entry) => roles.includes(entry.role) && entry.groupId)
    .flatMap((entry) => (entry.groupId ? [entry.groupId] : []));
}

function sectionEffects(
  section: SongSection,
  assignments: ReturnType<typeof assignShowFixtureGroups>,
  rng: () => number,
  settings: ShowGenerationSettings,
): LightingEffect[] {
  const effects: LightingEffect[] = [];
  const duration = Math.max(0.05, section.endSeconds - section.startSeconds);
  const beams = ids(assignments, ["rear-beams", "front-moving-heads"]);
  const washes = ids(assignments, ["wash"]);
  const bars = ids(assignments, ["led-bars"]);
  const blinders = ids(assignments, ["blinders"]);
  const strobes = ids(assignments, ["strobes"]);
  const spots = ids(assignments, ["front-moving-heads"]);
  const push = (effect: LightingEffect | null) => {
    if (effect) {
      effects.push(effect);
    }
  };

  if (section.kind === "intro" || section.kind === "outro") {
    push(makeEffect(rng, "wash", section.startSeconds, duration, washes, groupIds(assignments, ["wash"]), settings, {
      intensity: section.kind === "outro" ? 0.35 : 0.45,
      speed: 0.25,
      fadeInSeconds: 0.8,
      fadeOutSeconds: section.kind === "outro" ? 1.6 : 0.4,
    }));
    push(makeEffect(rng, "tilt-wave", section.startSeconds, duration, spots, groupIds(assignments, ["front-moving-heads"]), settings, {
      intensity: 0.4,
      speed: 0.22,
    }));
    return effects;
  }

  if (section.kind === "break" || section.kind === "melodic") {
    push(makeEffect(rng, "wash", section.startSeconds, duration, washes, groupIds(assignments, ["wash"]), settings, {
      intensity: 0.55,
      speed: 0.3,
    }));
    push(makeEffect(rng, "wave", section.startSeconds, duration, [...spots, ...bars], groupIds(assignments, ["front-moving-heads", "led-bars"]), settings, {
      intensity: 0.5,
      speed: 0.35,
    }));
    push(makeEffect(rng, "color-chase", section.startSeconds, duration, bars, groupIds(assignments, ["led-bars"]), settings, {
      intensity: 0.55,
      speed: 0.4,
    }));
    return effects;
  }

  if (section.kind === "build-up") {
    const steps = 4;
    for (let step = 0; step < steps; step += 1) {
      const start = section.startSeconds + (duration * step) / steps;
      const slice = duration / steps;
      const intensity = 0.35 + (step / (steps - 1)) * 0.55;
      const speed = 0.35 + step * 0.28;
      push(makeEffect(rng, "sweep", start, slice, beams, groupIds(assignments, ["rear-beams", "front-moving-heads"]), settings, {
        intensity,
        speed,
      }));
      if (step >= 2) {
        push(makeEffect(rng, "strobe-burst", start, slice, strobes, groupIds(assignments, ["strobes"]), settings, {
          intensity: 0.35 + step * 0.15,
          speed: 1 + step * 0.4,
        }));
      }
    }
    return effects;
  }

  if (section.kind === "fake-drop") {
    push(makeEffect(rng, "blackout", section.startSeconds, Math.min(0.18, duration * 0.25), [...beams, ...washes, ...bars, ...blinders, ...strobes], [], settings, {
      intensity: 1,
      fadeInSeconds: 0.01,
      fadeOutSeconds: 0.01,
    }));
    push(makeEffect(rng, "impact", section.startSeconds + 0.05, 0.35, [...beams, ...blinders], groupIds(assignments, ["rear-beams", "blinders"]), settings, {
      intensity: 1,
    }));
    return effects;
  }

  if (section.kind === "drop") {
    const patterns: LightingEffectType[] = ["circle", "fan", "chase", "sweep", "alternating"];
    const slices = Math.max(2, Math.round(duration / 4));
    for (let slice = 0; slice < slices; slice += 1) {
      const start = section.startSeconds + (duration * slice) / slices;
      const length = duration / slices;
      const pattern = patterns[(slice + Math.floor(rng() * patterns.length)) % patterns.length] ?? "circle";
      push(makeEffect(rng, pattern, start, length, beams, groupIds(assignments, ["rear-beams", "front-moving-heads"]), settings, {
        intensity: 0.95,
        speed: 0.8 + rng() * 0.5,
      }));
      push(makeEffect(rng, "color-chase", start, length, bars, groupIds(assignments, ["led-bars"]), settings, {
        intensity: 0.8,
        speed: 0.9,
      }));
    }
    push(makeEffect(rng, "wash", section.startSeconds, duration, washes, groupIds(assignments, ["wash"]), settings, {
      intensity: 0.7,
      speed: 0.45,
    }));
    return effects;
  }

  const patterns: LightingEffectType[] = ["wave", "fan", "sweep", "circle"];
  const slices = Math.max(2, Math.round(duration / 5));
  for (let slice = 0; slice < slices; slice += 1) {
    const start = section.startSeconds + (duration * slice) / slices;
    const pattern = patterns[slice % patterns.length] ?? "wave";
    push(makeEffect(rng, pattern, start, duration / slices, beams, groupIds(assignments, ["rear-beams", "front-moving-heads"]), settings, {
      intensity: 0.58,
      speed: 0.42 + slice * 0.05,
    }));
  }
  push(makeEffect(rng, "wash", section.startSeconds, duration, washes, groupIds(assignments, ["wash"]), settings, {
    intensity: 0.5,
    speed: 0.28,
  }));
  push(makeEffect(rng, "color-chase", section.startSeconds, duration, bars, groupIds(assignments, ["led-bars"]), settings, {
    intensity: 0.5,
    speed: 0.45,
  }));

  return effects;
}

function eventEffects(
  analysis: AudioAnalysis,
  assignments: ReturnType<typeof assignShowFixtureGroups>,
  rng: () => number,
  settings: ShowGenerationSettings,
): LightingEffect[] {
  const effects: LightingEffect[] = [];
  const beams = ids(assignments, ["rear-beams"]);
  const spots = ids(assignments, ["front-moving-heads"]);
  const strobes = ids(assignments, ["strobes"]);
  const blinders = ids(assignments, ["blinders"]);
  const bars = ids(assignments, ["led-bars"]);
  const kicks = analysis.soundEvents.filter((event) => event.soundClass === "kick");
  const snares = analysis.soundEvents.filter((event) => event.soundClass === "snare");
  const vocals = analysis.vocalRegions;

  kicks.forEach((kick, index) => {
    const section = analysis.sections.find(
      (entry) => kick.timeSeconds >= entry.startSeconds && kick.timeSeconds < entry.endSeconds,
    );
    const quiet = section?.kind === "break" || section?.kind === "intro" || section?.kind === "outro";
    const targets = quiet ? beams : index % 2 === 0 ? beams : [...beams, ...strobes];
    const effect = makeEffect(rng, "impact", kick.timeSeconds, 0.16, targets, groupIds(assignments, ["rear-beams", "strobes"]), settings, {
      intensity: (quiet ? 0.28 : 0.55) + kick.confidence * 0.35,
      color: index % 3 === 0 ? rgb(1, 0.85, 0.4) : rgb(0.4, 0.75, 1),
      fadeInSeconds: 0.01,
      fadeOutSeconds: 0.12,
    });
    if (effect) {
      effects.push(effect);
    }
  });

  snares.forEach((snare, index) => {
    if (index % 2 === 1) {
      return;
    }
    const effect = makeEffect(rng, "alternating", snare.timeSeconds, 0.12, spots, groupIds(assignments, ["front-moving-heads"]), settings, {
      intensity: 0.7,
      fadeInSeconds: 0.01,
      fadeOutSeconds: 0.08,
    });
    if (effect) {
      effects.push(effect);
    }
  });

  analysis.sections
    .filter((section) => section.kind === "drop")
    .forEach((section) => {
      const hop = analysis.lowFrequencyEnergy.hopSeconds;
      const startIndex = Math.max(0, Math.floor(section.startSeconds / hop));
      const endIndex = Math.min(
        analysis.lowFrequencyEnergy.values.length,
        Math.ceil(section.endSeconds / hop),
      );
      let lowSum = 0;
      let lowCount = 0;
      for (let index = startIndex; index < endIndex; index += 1) {
        lowSum += analysis.lowFrequencyEnergy.values[index] ?? 0;
        lowCount += 1;
      }
      const lowAverage = lowCount > 0 ? lowSum / lowCount : 0;
      let cutStart: number | null = null;
      for (let index = startIndex; index <= endIndex; index += 1) {
        const time = index * hop;
        const low = analysis.lowFrequencyEnergy.values[index] ?? 0;
        const inCut = index < endIndex && low < lowAverage * 0.45;
        if (inCut && cutStart === null) {
          cutStart = time;
        }
        if ((!inCut || index === endIndex) && cutStart !== null) {
          const duration = time - cutStart;
          if (duration >= 0.45 && duration <= 2.6) {
            const blackout = makeEffect(
              rng,
              "blackout",
              cutStart,
              Math.min(0.16, duration * 0.3),
              [...beams, ...spots, ...bars, ...blinders, ...strobes],
              [],
              settings,
              { intensity: 1, fadeInSeconds: 0.01, fadeOutSeconds: 0.01 },
            );
            const impact = makeEffect(
              rng,
              "impact",
              cutStart + duration,
              0.28,
              [...beams, ...blinders],
              groupIds(assignments, ["rear-beams", "blinders"]),
              settings,
              { intensity: 1 },
            );
            if (blackout) {
              effects.push(blackout);
            }
            if (impact) {
              effects.push(impact);
            }
          }
          cutStart = null;
        }
      }
    });

  analysis.sections
    .filter((section) => section.kind === "drop")
    .forEach((section) => {
      const hits = analysis.beats.filter(
        (beat) => beat.timeSeconds >= section.startSeconds && beat.timeSeconds < section.endSeconds && beat.index % 8 === 0,
      );
      hits.forEach((beat) => {
        const blinder = makeEffect(rng, "blinder-hit", beat.timeSeconds, 0.22, blinders, groupIds(assignments, ["blinders"]), settings, {
          intensity: 0.9,
          fadeInSeconds: 0.01,
        });
        const strobe = makeEffect(rng, "strobe-burst", beat.timeSeconds, 0.18, strobes, groupIds(assignments, ["strobes"]), settings, {
          intensity: 0.8,
          speed: 1.4,
        });
        if (blinder) {
          effects.push(blinder);
        }
        if (strobe) {
          effects.push(strobe);
        }
      });
    });

  vocals.forEach((region, index) => {
    if (index % 2 === 1 || region.endSeconds - region.startSeconds < 0.4) {
      return;
    }
    const effect = makeEffect(rng, "pulse", region.startSeconds, Math.min(0.6, region.endSeconds - region.startSeconds), bars, groupIds(assignments, ["led-bars"]), settings, {
      intensity: 0.45,
      color: rgb(1, 0.55, 0.75),
    });
    if (effect) {
      effects.push(effect);
    }
  });

  return effects;
}

export function generateLightingShow(input: {
  analysis: AudioAnalysis;
  fixtures: readonly Fixture[];
  groups: readonly FixtureGroup[];
  settings: ShowGenerationSettings;
}): GeneratedLightingShow {
  const rng = createSeededRng(input.settings.seed);
  const fixtureGroups = assignShowFixtureGroups(input.fixtures, input.groups);
  const effects = [
    ...input.analysis.sections.flatMap((section) =>
      sectionEffects(section, fixtureGroups, rng, input.settings),
    ),
    ...eventEffects(input.analysis, fixtureGroups, rng, input.settings),
  ].sort((a, b) => a.startSeconds - b.startSeconds);

  return {
    schemaVersion: SHOW_SCHEMA_VERSION,
    seed: input.settings.seed,
    generatedAt: nowIso(),
    durationSeconds: input.analysis.durationSeconds,
    analysisVersion: input.analysis.version,
    settings: { ...input.settings },
    fixtureGroups,
    effects,
  };
}

export function cuesFromGeneratedShow(show: GeneratedLightingShow, sections: SongSection[]): LightingCue[] {
  const sectionCues = sections.map((section) => ({
    id: createId("cue"),
    name: section.kind,
    timeSeconds: section.startSeconds,
  }));
  const dropCues = show.effects
    .filter((effect) => effect.type === "blinder-hit")
    .slice(0, 24)
    .map((effect) => ({
      id: createId("cue"),
      name: effect.name,
      timeSeconds: effect.startSeconds,
    }));
  return [...sectionCues, ...dropCues].sort((a, b) => a.timeSeconds - b.timeSeconds);
}
