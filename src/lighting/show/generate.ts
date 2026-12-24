import type { AudioAnalysis, SongSection } from "@/audio/types";
import { createId, nowIso } from "@/core/ids";
import { clamp01, rgb, type Rgb } from "@/core/math";
import type { LightingCue } from "@/core/project/types";
import {
  assignShowFixtureGroups,
  fixturesForRole,
} from "@/lighting/show/assignGroups";
import {
  averageShowCurve,
  beatTimesFromAnalysis,
  cyclesPerSecond,
  nearestBeatTime,
  phraseBeatCount,
  phrasesForSection,
  sectionFeelForKind,
} from "@/lighting/show/beatSync";
import { createSeededRng, pickIndex } from "@/lighting/show/rng";
import {
  SHOW_SCHEMA_VERSION,
  type GeneratedLightingShow,
  type LightingEffect,
  type LightingEffectType,
  type ShowGenerationSettings,
  type ShowGroupRole,
  type ShowSectionFeel,
} from "@/lighting/show/types";
import type { Fixture, FixtureGroup } from "@/lighting/types";

const PALETTES: Rgb[][] = [
  [rgb(0.2, 0.55, 1), rgb(0.95, 0.25, 0.55), rgb(1, 0.82, 0.3)],
  [rgb(0.15, 0.9, 0.75), rgb(0.55, 0.25, 1), rgb(1, 0.4, 0.2)],
  [rgb(1, 0.2, 0.25), rgb(1, 0.75, 0.15), rgb(0.3, 0.45, 1)],
  [rgb(0.85, 0.9, 1), rgb(0.35, 0.7, 1), rgb(0.9, 0.4, 0.85)],
];

function colorAt(
  rng: () => number,
  variance: number,
): { color: Rgb; secondary: Rgb } {
  const palette = PALETTES[pickIndex(rng, PALETTES.length)] ??
    PALETTES[0] ?? [rgb(1, 1, 1)];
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

function ids(
  assignments: ReturnType<typeof assignShowFixtureGroups>,
  roles: ShowGroupRole[],
): string[] {
  return [
    ...new Set(roles.flatMap((role) => fixturesForRole(assignments, role))),
  ];
}

function groupIds(
  assignments: ReturnType<typeof assignShowFixtureGroups>,
  roles: ShowGroupRole[],
): string[] {
  return assignments
    .filter((entry) => roles.includes(entry.role) && entry.groupId)
    .flatMap((entry) => (entry.groupId ? [entry.groupId] : []));
}

function speedFor(
  type: LightingEffectType,
  bpm: number,
  kind: SongSection["kind"],
): number {
  const drop = kind === "drop" || kind === "fake-drop";
  switch (type) {
    case "circle":
      return cyclesPerSecond(bpm, drop ? 8 : 16);
    case "sweep":
      return cyclesPerSecond(bpm, drop ? 8 : 16);
    case "fan":
      return cyclesPerSecond(bpm, 16);
    case "wave":
    case "tilt-wave":
      return cyclesPerSecond(bpm, drop ? 8 : 16);
    case "chase":
    case "color-chase":
      return cyclesPerSecond(bpm, 4);
    case "alternating":
      return cyclesPerSecond(bpm, 4);
    case "wash":
      return cyclesPerSecond(bpm, 16);
    case "strobe-burst":
      return cyclesPerSecond(bpm, 0.25);
    default:
      return cyclesPerSecond(bpm, 4);
  }
}

function sectionColors(palette: Rgb[]): { color: Rgb; secondary: Rgb } {
  return {
    color: palette[0] ?? rgb(1, 1, 1),
    secondary: palette[1] ?? rgb(1, 0.8, 0.4),
  };
}

function patternsFor(kind: SongSection["kind"]): LightingEffectType[] {
  switch (kind) {
    case "intro":
    case "outro":
      return ["tilt-wave", "wash", "fan"];
    case "break":
    case "melodic":
      return ["wave", "fan", "tilt-wave", "sweep"];
    case "build-up":
      return ["sweep", "chase", "fan", "circle"];
    case "drop":
      return ["circle", "fan", "chase", "sweep", "alternating"];
    case "fake-drop":
      return ["fan", "sweep"];
    default:
      return ["wave", "fan", "sweep", "circle"];
  }
}

function baseIntensity(kind: SongSection["kind"]): number {
  switch (kind) {
    case "intro":
      return 0.42;
    case "outro":
      return 0.34;
    case "break":
    case "melodic":
      return 0.5;
    case "build-up":
      return 0.4;
    case "drop":
      return 0.92;
    case "fake-drop":
      return 0.7;
    default:
      return 0.58;
  }
}

function sectionEffects(
  section: SongSection,
  analysis: AudioAnalysis,
  assignments: ReturnType<typeof assignShowFixtureGroups>,
  rng: () => number,
  settings: ShowGenerationSettings,
  beatTimes: number[],
): LightingEffect[] {
  const effects: LightingEffect[] = [];
  const duration = Math.max(0.05, section.endSeconds - section.startSeconds);
  const beams = ids(assignments, ["rear-beams", "front-moving-heads", "lasers"]);
  const washes = ids(assignments, ["wash"]);
  const bars = ids(assignments, ["led-bars", "led-strips"]);
  const blinders = ids(assignments, ["blinders"]);
  const strobes = ids(assignments, ["strobes"]);
  const spots = ids(assignments, ["front-moving-heads"]);
  const bpm = analysis.bpm > 0 ? analysis.bpm : 120;
  const energyCurve =
    analysis.dynamicIntensity.values.length > 0
      ? analysis.dynamicIntensity
      : analysis.rmsEnergy;
  const palette = PALETTES[pickIndex(rng, PALETTES.length)] ??
    PALETTES[0] ?? [rgb(1, 1, 1)];
  const phrases = phrasesForSection(
    section,
    beatTimes,
    phraseBeatCount(section.kind),
  );
  const patterns = patternsFor(section.kind);
  const push = (effect: LightingEffect | null) => {
    if (effect) {
      effects.push(effect);
    }
  };

  if (section.kind === "fake-drop") {
    const hitAt = nearestBeatTime(
      beatTimes,
      section.startSeconds + 0.05,
      section.startSeconds,
      section.endSeconds,
    );
    push(
      makeEffect(
        rng,
        "blackout",
        section.startSeconds,
        Math.min(0.18, duration * 0.25),
        [...beams, ...washes, ...bars, ...blinders, ...strobes],
        [],
        settings,
        {
          intensity: 1,
          fadeInSeconds: 0.01,
          fadeOutSeconds: 0.01,
        },
      ),
    );
    push(
      makeEffect(
        rng,
        "impact",
        hitAt,
        0.35,
        [...beams, ...blinders],
        groupIds(assignments, ["rear-beams", "blinders"]),
        settings,
        {
          intensity: 1,
        },
      ),
    );
  }

  phrases.forEach((phrase) => {
    const length = Math.max(0.05, phrase.endSeconds - phrase.startSeconds);
    const energy = averageShowCurve(
      energyCurve,
      phrase.startSeconds,
      phrase.endSeconds,
    );
    const low = averageShowCurve(
      analysis.lowFrequencyEnergy,
      phrase.startSeconds,
      phrase.endSeconds,
    );
    const rise =
      section.kind === "build-up"
        ? phrase.index / Math.max(1, phrases.length - 1)
        : 0;
    const intensity = clamp01(
      baseIntensity(section.kind) * (0.58 + energy * 0.5) + rise * 0.38,
    );
    const colors = sectionColors(palette);
    const pattern = patterns[0] ?? "wave";
    const start = phrase.startSeconds;
    const fadeIn =
      phrase.index === 0 &&
      (section.kind === "intro" || section.kind === "outro")
        ? 0.7
        : 0.06;
    const fadeOut =
      section.kind === "outro" && phrase.index === phrases.length - 1
        ? 1.2
        : 0.1;

    if (section.kind === "intro" || section.kind === "outro") {
      push(
        makeEffect(
          rng,
          "wash",
          start,
          length,
          washes,
          groupIds(assignments, ["wash"]),
          settings,
          {
            intensity: intensity * 0.9,
            speed: speedFor("wash", bpm, section.kind),
            color: colors.color,
            secondaryColor: colors.secondary,
            fadeInSeconds: fadeIn,
            fadeOutSeconds: fadeOut,
          },
        ),
      );
      push(
        makeEffect(
          rng,
          "tilt-wave",
          start,
          length,
          spots,
          groupIds(assignments, ["front-moving-heads"]),
          settings,
          {
            intensity: intensity * 0.82,
            speed: speedFor("tilt-wave", bpm, section.kind),
            color: colors.color,
            secondaryColor: colors.secondary,
            fadeInSeconds: fadeIn,
            fadeOutSeconds: fadeOut,
          },
        ),
      );
      if (energy > 0.42) {
        push(
          makeEffect(
            rng,
            "color-chase",
            start,
            length,
            bars,
            groupIds(assignments, ["led-bars"]),
            settings,
            {
              intensity: intensity * 0.7,
              speed: speedFor("color-chase", bpm, section.kind),
              color: colors.color,
              secondaryColor: colors.secondary,
            },
          ),
        );
      }
      return;
    }

    if (section.kind === "break" || section.kind === "melodic") {
      push(
        makeEffect(
          rng,
          "wash",
          start,
          length,
          washes,
          groupIds(assignments, ["wash"]),
          settings,
          {
            intensity: intensity,
            speed: speedFor("wash", bpm, section.kind),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      push(
        makeEffect(
          rng,
          pattern === "wash" ? "wave" : pattern,
          start,
          length,
          [...spots, ...beams],
          groupIds(assignments, ["front-moving-heads", "rear-beams"]),
          settings,
          {
            intensity: intensity * 0.88,
            speed: speedFor(pattern, bpm, section.kind),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      push(
        makeEffect(
          rng,
          "color-chase",
          start,
          length,
          bars,
          groupIds(assignments, ["led-bars"]),
          settings,
          {
            intensity: intensity * 0.92,
            speed: speedFor("color-chase", bpm, section.kind),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      return;
    }

    if (section.kind === "build-up") {
      push(
        makeEffect(
          rng,
          pattern,
          start,
          length,
          beams,
          groupIds(assignments, ["rear-beams", "front-moving-heads"]),
          settings,
          {
            intensity,
            speed: speedFor(pattern, bpm, section.kind) * (1 + rise * 0.8),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      push(
        makeEffect(
          rng,
          "wash",
          start,
          length,
          washes,
          groupIds(assignments, ["wash"]),
          settings,
          {
            intensity: intensity * 0.7,
            speed: speedFor("wash", bpm, section.kind),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      if (rise >= 0.45) {
        push(
          makeEffect(
            rng,
            "strobe-burst",
            start,
            length,
            strobes,
            groupIds(assignments, ["strobes"]),
            settings,
            {
              intensity: 0.32 + rise * 0.5,
              speed: speedFor("strobe-burst", bpm, section.kind) * (1 + rise),
            },
          ),
        );
      }
      return;
    }

    if (section.kind === "drop") {
      push(
        makeEffect(
          rng,
          pattern,
          start,
          length,
          beams,
          groupIds(assignments, ["rear-beams", "front-moving-heads"]),
          settings,
          {
            intensity,
            speed: speedFor(pattern, bpm, section.kind),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      push(
        makeEffect(
          rng,
          "color-chase",
          start,
          length,
          bars,
          groupIds(assignments, ["led-bars"]),
          settings,
          {
            intensity: clamp01(0.7 + low * 0.28),
            speed: speedFor("color-chase", bpm, section.kind),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      push(
        makeEffect(
          rng,
          "wash",
          start,
          length,
          washes,
          groupIds(assignments, ["wash"]),
          settings,
          {
            intensity: intensity * 0.78,
            speed: speedFor("wash", bpm, section.kind),
            color: colors.secondary,
            secondaryColor: colors.color,
          },
        ),
      );
      return;
    }

    push(
      makeEffect(
        rng,
        pattern,
        start,
        length,
        beams,
        groupIds(assignments, ["rear-beams", "front-moving-heads"]),
        settings,
        {
          intensity,
          speed: speedFor(pattern, bpm, section.kind),
          color: colors.color,
          secondaryColor: colors.secondary,
        },
      ),
    );
    push(
      makeEffect(
        rng,
        "wash",
        start,
        length,
        washes,
        groupIds(assignments, ["wash"]),
        settings,
        {
          intensity: intensity * 0.86,
          speed: speedFor("wash", bpm, section.kind),
          color: colors.color,
          secondaryColor: colors.secondary,
        },
      ),
    );
    push(
      makeEffect(
        rng,
        "color-chase",
        start,
        length,
        bars,
        groupIds(assignments, ["led-bars"]),
        settings,
        {
          intensity: intensity * 0.9,
          speed: speedFor("color-chase", bpm, section.kind),
          color: colors.color,
          secondaryColor: colors.secondary,
        },
      ),
    );
  });

  return effects;
}

function eventEffects(
  analysis: AudioAnalysis,
  assignments: ReturnType<typeof assignShowFixtureGroups>,
  rng: () => number,
  settings: ShowGenerationSettings,
): LightingEffect[] {
  const effects: LightingEffect[] = [];
  const beams = ids(assignments, ["rear-beams", "lasers"]);
  const spots = ids(assignments, ["front-moving-heads"]);
  const strobes = ids(assignments, ["strobes"]);
  const blinders = ids(assignments, ["blinders"]);
  const bars = ids(assignments, ["led-bars", "led-strips"]);
  const kicks = analysis.soundEvents.filter(
    (event) => event.soundClass === "kick",
  );
  const snares = analysis.soundEvents.filter(
    (event) => event.soundClass === "snare",
  );
  const hats = analysis.soundEvents.filter(
    (event) => event.soundClass === "hihat",
  );
  const vocals = analysis.vocalRegions;
  const beatTimes = beatTimesFromAnalysis(analysis);

  kicks.forEach((kick) => {
    const section = analysis.sections.find(
      (entry) =>
        kick.timeSeconds >= entry.startSeconds &&
        kick.timeSeconds < entry.endSeconds,
    );
    const quiet =
      section?.kind === "break" ||
      section?.kind === "intro" ||
      section?.kind === "outro";
    const targets = quiet ? beams : [...beams, ...strobes];
    const kickTime = nearestBeatTime(
      beatTimes,
      kick.timeSeconds,
      kick.timeSeconds - 0.08,
      kick.timeSeconds + 0.08,
    );
    const effect = makeEffect(
      rng,
      "impact",
      kickTime,
      0.16,
      targets,
      groupIds(assignments, ["rear-beams", "strobes"]),
      settings,
      {
        intensity: (quiet ? 0.28 : 0.55) + kick.confidence * 0.35,
        color: rgb(1, 0.85, 0.4),
        fadeInSeconds: 0.01,
        fadeOutSeconds: 0.12,
      },
    );
    if (effect) {
      effects.push(effect);
    }
  });

  snares.forEach((snare) => {
    const snareTime = nearestBeatTime(
      beatTimes,
      snare.timeSeconds,
      snare.timeSeconds - 0.08,
      snare.timeSeconds + 0.08,
    );
    const effect = makeEffect(
      rng,
      "pulse",
      snareTime,
      0.12,
      spots,
      groupIds(assignments, ["front-moving-heads"]),
      settings,
      {
        intensity: 0.42,
        fadeInSeconds: 0.01,
        fadeOutSeconds: 0.08,
      },
    );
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
        (beat) =>
          beat.timeSeconds >= section.startSeconds &&
          beat.timeSeconds < section.endSeconds &&
          beat.index % 8 === 0,
      );
      hits.forEach((beat) => {
        const blinder = makeEffect(
          rng,
          "blinder-hit",
          beat.timeSeconds,
          0.22,
          blinders,
          groupIds(assignments, ["blinders"]),
          settings,
          {
            intensity: 0.9,
            fadeInSeconds: 0.01,
          },
        );
        const strobe = makeEffect(
          rng,
          "strobe-burst",
          beat.timeSeconds,
          0.18,
          strobes,
          groupIds(assignments, ["strobes"]),
          settings,
          {
            intensity: 0.8,
            speed: 1.4,
          },
        );
        if (blinder) {
          effects.push(blinder);
        }
        if (strobe) {
          effects.push(strobe);
        }
      });
    });

  hats.forEach((hat, index) => {
    if (index % 2 === 1) {
      return;
    }
    const section = analysis.sections.find(
      (entry) =>
        hat.timeSeconds >= entry.startSeconds &&
        hat.timeSeconds < entry.endSeconds,
    );
    if (
      section?.kind === "intro" ||
      section?.kind === "outro" ||
      section?.kind === "break"
    ) {
      return;
    }
    const effect = makeEffect(
      rng,
      "pulse",
      hat.timeSeconds,
      0.09,
      bars,
      groupIds(assignments, ["led-bars"]),
      settings,
      {
        intensity: 0.28 + hat.confidence * 0.3,
        color: rgb(0.85, 0.95, 1),
        fadeInSeconds: 0.01,
        fadeOutSeconds: 0.06,
      },
    );
    if (effect) {
      effects.push(effect);
    }
  });

  vocals.forEach((region, index) => {
    if (index % 2 === 1 || region.endSeconds - region.startSeconds < 0.4) {
      return;
    }
    const effect = makeEffect(
      rng,
      "pulse",
      region.startSeconds,
      Math.min(0.6, region.endSeconds - region.startSeconds),
      bars,
      groupIds(assignments, ["led-bars"]),
      settings,
      {
        intensity: 0.45,
        color: rgb(1, 0.55, 0.75),
      },
    );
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
  const beatTimes = beatTimesFromAnalysis(input.analysis);
  const effects = [
    ...input.analysis.sections.flatMap((section) =>
      sectionEffects(
        section,
        input.analysis,
        fixtureGroups,
        rng,
        input.settings,
        beatTimes,
      ),
    ),
    ...eventEffects(input.analysis, fixtureGroups, rng, input.settings),
  ].sort((a, b) => a.startSeconds - b.startSeconds);
  const sectionFeels: ShowSectionFeel[] = input.analysis.sections.map(
    (section) => ({
      ...sectionFeelForKind(section.kind),
      startSeconds: section.startSeconds,
      endSeconds: section.endSeconds,
    }),
  );
  const energySource =
    input.analysis.dynamicIntensity.values.length > 0
      ? input.analysis.dynamicIntensity
      : input.analysis.rmsEnergy;

  return {
    schemaVersion: SHOW_SCHEMA_VERSION,
    seed: input.settings.seed,
    generatedAt: nowIso(),
    durationSeconds: input.analysis.durationSeconds,
    analysisVersion: input.analysis.version,
    settings: { ...input.settings },
    fixtureGroups,
    effects,
    bpm: input.analysis.bpm,
    beatTimes,
    sectionFeels,
    energy: {
      hopSeconds: energySource.hopSeconds,
      values: [...energySource.values],
    },
    lowEnergy: {
      hopSeconds: input.analysis.lowFrequencyEnergy.hopSeconds,
      values: [...input.analysis.lowFrequencyEnergy.values],
    },
  };
}

export function cuesFromGeneratedShow(
  show: GeneratedLightingShow,
  sections: SongSection[],
): LightingCue[] {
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
  return [...sectionCues, ...dropCues].sort(
    (a, b) => a.timeSeconds - b.timeSeconds,
  );
}
