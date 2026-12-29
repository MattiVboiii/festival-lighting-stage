import { detectBassDips } from "@/audio/analysis/bars";
import type { AudioAnalysis, SongSection } from "@/audio/types";
import { createId, nowIso } from "@/core/ids";
import { rgb } from "@/core/math";
import type { LightingCue } from "@/core/project/types";
import { assignShowFixtureGroups } from "@/lighting/show/assignGroups";
import {
  beatTimesFromAnalysis,
  cyclesPerSecond,
  nearestBeatTime,
  sampleShowCurve,
  sectionFeelForKind,
} from "@/lighting/show/beatSync";
import { groupIds, ids, makeEffect } from "@/lighting/show/factory";
import { inferShowGenre, paletteForGenre } from "@/lighting/show/genre";
import { allowStrobes } from "@/lighting/show/genreSequences";
import { programSectionLooks } from "@/lighting/show/looks";
import { cueAtTime, type LookWindow } from "@/lighting/show/rigCue";
import { createSeededRng } from "@/lighting/show/rng";
import {
  SHOW_SCHEMA_VERSION,
  type GeneratedLightingShow,
  type LightingEffect,
  type ShowGenerationSettings,
  type ShowSectionFeel,
} from "@/lighting/show/types";
import type { Fixture, FixtureGroup } from "@/lighting/types";

const LOOK_EFFECT_TYPES = new Set([
  "position",
  "circle",
  "sweep",
  "fan",
  "wave",
  "tilt-wave",
  "chase",
  "alternating",
  "color-chase",
  "wash",
]);

const GATED_EVENT_TYPES = new Set(["pulse", "impact", "color-chase"]);

function litFixtureIdsAt(
  lookEffects: LightingEffect[],
  timeSeconds: number,
): Set<string> {
  const lit = new Set<string>();
  for (const effect of lookEffects) {
    if (!LOOK_EFFECT_TYPES.has(effect.type)) {
      continue;
    }
    if (
      timeSeconds < effect.startSeconds ||
      timeSeconds >= effect.startSeconds + effect.durationSeconds
    ) {
      continue;
    }
    for (const fixtureId of effect.fixtureIds) {
      lit.add(fixtureId);
    }
  }
  return lit;
}

function gateEventEffects(
  events: LightingEffect[],
  lookEffects: LightingEffect[],
): LightingEffect[] {
  return events.flatMap((event) => {
    if (!GATED_EVENT_TYPES.has(event.type)) {
      return [event];
    }
    const lit = litFixtureIdsAt(lookEffects, event.startSeconds + 0.01);
    const fixtureIds = event.fixtureIds.filter((id) => lit.has(id));
    if (fixtureIds.length === 0) {
      return [];
    }
    return [{ ...event, fixtureIds }];
  });
}

function nearBeat(beatTimes: number[], timeSeconds: number): boolean {
  const snapped = nearestBeatTime(
    beatTimes,
    timeSeconds,
    timeSeconds - 0.08,
    timeSeconds + 0.08,
  );
  return Math.abs(snapped - timeSeconds) <= 0.08;
}

function dropRangesFromSections(analysis: AudioAnalysis) {
  return analysis.sections
    .filter((section) => section.kind === "drop")
    .map((section) => ({
      startSeconds: section.startSeconds,
      endSeconds: section.endSeconds,
    }));
}

function eventEffects(
  analysis: AudioAnalysis,
  assignments: ReturnType<typeof assignShowFixtureGroups>,
  rng: () => number,
  settings: ShowGenerationSettings,
  windows: LookWindow[],
): LightingEffect[] {
  const effects: LightingEffect[] = [];
  const beams = ids(assignments, ["rear-beams"]);
  const lasers = ids(assignments, ["lasers"]);
  const spots = ids(assignments, ["front-moving-heads"]);
  const washes = ids(assignments, ["wash"]);
  const strobes = ids(assignments, ["strobes"]);
  const blinders = ids(assignments, ["blinders"]);
  const bars = ids(assignments, ["led-bars", "led-strips"]);
  const showGenre = inferShowGenre(analysis);
  const palette = paletteForGenre(
    showGenre,
    Math.floor(settings.seed + analysis.bpm),
  );
  const kickColor = palette[0] ?? rgb(1, 0.85, 0.4);
  const accentColor = palette[1] ?? rgb(1, 0.55, 0.75);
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
  const beatPeriod =
    analysis.beatGrid.intervalSeconds > 0
      ? analysis.beatGrid.intervalSeconds
      : analysis.bpm > 0
        ? 60 / analysis.bpm
        : 0.5;
  const beatLow = beatTimes.map((beat) =>
    sampleShowCurve(analysis.lowFrequencyEnergy, beat),
  );
  const dropRanges = dropRangesFromSections(analysis);
  const musicEndSeconds =
    analysis.sections.find((section) => section.kind === "outro")
      ?.startSeconds ?? analysis.durationSeconds;
  const bassDips = detectBassDips({
    beats: beatTimes,
    beatLow,
    beatPeriod,
    musicEndSeconds,
    dropRanges,
  });
  let lastSnarePulse = -1;

  kicks.forEach((kick, kickIndex) => {
    if (showGenre === "hiphop") {
      return;
    }
    const section = analysis.sections.find(
      (entry) =>
        kick.timeSeconds >= entry.startSeconds &&
        kick.timeSeconds < entry.endSeconds,
    );
    const dropHit = section?.kind === "drop" || section?.kind === "fake-drop";
    const buildupHit = section?.kind === "build-up";
    const buildupProgress =
      buildupHit && section
        ? Math.min(
            1,
            Math.max(
              0,
              (kick.timeSeconds - section.startSeconds) /
                Math.max(0.05, section.endSeconds - section.startSeconds),
            ),
          )
        : 0;
    const vocalHit =
      section?.kind === "verse" ||
      section?.kind === "melodic" ||
      analysis.vocalRegions.some(
        (region) =>
          kick.timeSeconds >= region.startSeconds &&
          kick.timeSeconds < region.endSeconds,
      );
    const quiet =
      section?.kind === "break" ||
      section?.kind === "intro" ||
      section?.kind === "outro";
    const kickTime = nearestBeatTime(
      beatTimes,
      kick.timeSeconds,
      kick.timeSeconds - 0.08,
      kick.timeSeconds + 0.08,
    );
    const cue = cueAtTime(windows, kickTime);
    const liveTargets = dropHit
      ? [...beams, ...spots]
      : buildupHit
        ? beams
        : vocalHit
          ? [...spots, ...bars]
          : quiet
            ? [...washes, ...bars]
            : [...beams, ...bars];
    const sliceOdd = cue?.spread === "odd-even" || cue?.spread === "left-right";
    const targets = liveTargets.filter((_, index) =>
      sliceOdd ? index % 2 === kickIndex % 2 : true,
    );
    const roles = dropHit
      ? (["rear-beams", "front-moving-heads"] as const)
      : buildupHit
        ? (["rear-beams"] as const)
        : vocalHit
          ? (["front-moving-heads", "led-bars"] as const)
          : quiet
            ? (["wash", "led-bars"] as const)
            : (["rear-beams", "led-bars"] as const);
    const effect = makeEffect(
      rng,
      dropHit || buildupHit ? "pulse" : "impact",
      kickTime,
      dropHit ? 0.12 : 0.16,
      targets,
      groupIds(assignments, [...roles]),
      settings,
      {
        intensity:
          (dropHit
            ? 0.82
            : buildupHit
              ? 0.38 + buildupProgress * 0.36
              : quiet
                ? 0.38
                : vocalHit
                  ? 0.5
                  : 0.48) +
          kick.confidence * 0.22,
        color: dropHit ? accentColor : kickColor,
        fadeInSeconds: 0.01,
        fadeOutSeconds: 0.1,
      },
    );
    if (effect) {
      effects.push(effect);
    }
    if (dropHit && kickIndex % 4 === 0 && lasers.length > 0) {
      const laserPulse = makeEffect(
        rng,
        "pulse",
        kickTime,
        0.14,
        lasers,
        groupIds(assignments, ["lasers"]),
        settings,
        {
          intensity: 0.7 + kick.confidence * 0.2,
          color: accentColor,
          fadeInSeconds: 0.01,
          fadeOutSeconds: 0.1,
        },
      );
      if (laserPulse) {
        effects.push(laserPulse);
      }
    }
  });

  snares.forEach((snare) => {
    const section = analysis.sections.find(
      (entry) =>
        snare.timeSeconds >= entry.startSeconds &&
        snare.timeSeconds < entry.endSeconds,
    );
    const beatIdx = analysis.beats.findIndex(
      (beat) => Math.abs(beat.timeSeconds - snare.timeSeconds) < 0.06,
    );
    const phase = beatIdx >= 0 ? beatIdx % 4 : -1;
    if (phase !== 1 && phase !== 3) {
      return;
    }
    if (section?.kind === "intro" || section?.kind === "outro") {
      return;
    }
    if (
      showGenre !== "hiphop" &&
      section?.kind !== "drop" &&
      section?.kind !== "build-up" &&
      section?.kind !== "groove" &&
      section?.kind !== "verse" &&
      section?.kind !== "break"
    ) {
      return;
    }
    if (!nearBeat(beatTimes, snare.timeSeconds)) {
      return;
    }
    if (snare.timeSeconds - lastSnarePulse < 0.18) {
      return;
    }
    lastSnarePulse = snare.timeSeconds;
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
        color: accentColor,
        fadeInSeconds: 0.01,
        fadeOutSeconds: 0.08,
      },
    );
    if (effect) {
      effects.push(effect);
    }
  });

  bassDips.forEach((dip) => {
    const dipDuration = Math.max(0.05, dip.endSeconds - dip.startSeconds);
    const blackout = makeEffect(
      rng,
      "blackout",
      dip.startSeconds,
      Math.min(0.14, dipDuration * 0.55),
      [...beams, ...spots, ...bars, ...blinders, ...strobes, ...lasers],
      [],
      settings,
      { intensity: 1, fadeInSeconds: 0.01, fadeOutSeconds: 0.01 },
    );
    const flash = makeEffect(
      rng,
      dip.kind === "pre-drop" ? "blinder-hit" : "impact",
      dip.endSeconds,
      dip.kind === "pre-drop" ? 0.2 : 0.26,
      dip.kind === "pre-drop"
        ? [...blinders, ...beams]
        : [...beams, ...blinders],
      groupIds(assignments, ["blinders", "rear-beams"]),
      settings,
      {
        intensity: 1,
        color: kickColor,
        fadeInSeconds: 0.01,
        fadeOutSeconds: 0.08,
      },
    );
    if (blackout) {
      effects.push(blackout);
    }
    if (flash) {
      effects.push(flash);
    }
  });

  analysis.sections
    .filter((section) => section.kind === "build-up")
    .forEach((section) => {
      const lateStart =
        section.startSeconds +
        (section.endSeconds - section.startSeconds) * 0.55;
      const hits = analysis.beats.filter(
        (beat) =>
          beat.timeSeconds >= lateStart &&
          beat.timeSeconds < section.endSeconds - 0.2 &&
          beat.index % 4 === 0,
      );
      hits.forEach((beat) => {
        const progress = Math.min(
          1,
          Math.max(
            0,
            (beat.timeSeconds - section.startSeconds) /
              Math.max(0.05, section.endSeconds - section.startSeconds),
          ),
        );
        const blinder = makeEffect(
          rng,
          "blinder-hit",
          beat.timeSeconds,
          0.16,
          blinders,
          groupIds(assignments, ["blinders"]),
          settings,
          {
            intensity: 0.48 + progress * 0.4,
            color: palette[2] ?? rgb(0.96, 0.96, 1),
            fadeInSeconds: 0.01,
          },
        );
        if (blinder) {
          effects.push(blinder);
        }
      });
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
            color: palette[2] ?? rgb(0.96, 0.96, 1),
            fadeInSeconds: 0.01,
          },
        );
        if (blinder) {
          effects.push(blinder);
        }
      });
    });

  hats.forEach((hat, index) => {
    if (index % 4 !== 0) {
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
      section?.kind === "break" ||
      section?.kind === "verse" ||
      section?.kind === "melodic"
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
        color: palette[2] ?? rgb(0.85, 0.95, 1),
        fadeInSeconds: 0.01,
        fadeOutSeconds: 0.06,
      },
    );
    if (effect) {
      effects.push(effect);
    }
  });

  vocals.forEach((region) => {
    if (region.endSeconds - region.startSeconds < 0.35) {
      return;
    }
    const duration = Math.min(0.9, region.endSeconds - region.startSeconds);
    const spotCue = makeEffect(
      rng,
      "pulse",
      region.startSeconds,
      duration,
      [...spots, ...washes],
      groupIds(assignments, ["front-moving-heads", "wash"]),
      settings,
      {
        intensity: 0.42 + region.confidence * 0.28,
        color: accentColor,
        fadeInSeconds: 0.08,
        fadeOutSeconds: 0.18,
      },
    );
    const barCue = makeEffect(
      rng,
      "color-chase",
      region.startSeconds,
      duration,
      bars,
      groupIds(assignments, ["led-bars"]),
      settings,
      {
        intensity: 0.5 + region.confidence * 0.2,
        speed: cyclesPerSecond(analysis.bpm, 4),
        color: accentColor,
        secondaryColor: kickColor,
      },
    );
    if (spotCue) {
      effects.push(spotCue);
    }
    if (barCue) {
      effects.push(barCue);
    }
  });

  const strobeGroupIds = groupIds(assignments, [
    "rear-beams",
    "front-moving-heads",
    "wash",
    "strobes",
  ]);
  analysis.beats.forEach((beat) => {
    const section = analysis.sections.find(
      (entry) =>
        beat.timeSeconds >= entry.startSeconds &&
        beat.timeSeconds < entry.endSeconds,
    );
    if (!section || !allowStrobes(showGenre, section.kind)) {
      return;
    }
    const duration = Math.max(0.05, section.endSeconds - section.startSeconds);
    const progress = Math.min(
      1,
      Math.max(0, (beat.timeSeconds - section.startSeconds) / duration),
    );
    if (
      section.kind === "build-up" &&
      (progress < 0.5 || beat.timeSeconds >= section.endSeconds - 0.28)
    ) {
      return;
    }
    const hiphopAccent = beat.index % 4 === 1 || beat.index % 4 === 3;
    if (showGenre === "hiphop" && !hiphopAccent) {
      return;
    }
    const cue = cueAtTime(windows, beat.timeSeconds);
    const strobeHz =
      cue && cue.strobeHz > 0
        ? cue.strobeHz
        : section.kind === "build-up"
          ? 4
          : 8;
    const strobe = makeEffect(
      rng,
      "strobe-burst",
      beat.timeSeconds,
      Math.max(0.16, beatPeriod * (section.kind === "build-up" ? 0.42 : 0.48)),
      [...beams, ...spots, ...washes, ...strobes],
      strobeGroupIds,
      settings,
      {
        name: cue ? `${cue.name} strobe` : "strobe-burst",
        intensity: 1,
        speed: strobeHz,
        fadeInSeconds: 0.008,
        fadeOutSeconds: 0.02,
      },
    );
    if (strobe) {
      effects.push(strobe);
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
  const programmed = input.analysis.sections.map((section) =>
    programSectionLooks(
      section,
      input.analysis,
      fixtureGroups,
      rng,
      input.settings,
      beatTimes,
      input.fixtures,
    ),
  );
  const lookEffects = programmed.flatMap((entry) => entry.effects);
  const windows = programmed.flatMap((entry) => entry.windows);
  const effects = [
    ...lookEffects,
    ...gateEventEffects(
      eventEffects(input.analysis, fixtureGroups, rng, input.settings, windows),
      lookEffects,
    ),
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
    kickTimes: input.analysis.soundEvents
      .filter((event) => event.soundClass === "kick")
      .map((event) => event.timeSeconds),
    snareTimes: input.analysis.soundEvents
      .filter((event) => event.soundClass === "snare")
      .map((event) => event.timeSeconds),
    hatTimes: input.analysis.soundEvents
      .filter((event) => event.soundClass === "hihat")
      .map((event) => event.timeSeconds),
    vocalRegions: input.analysis.vocalRegions.map((region) => ({
      startSeconds: region.startSeconds,
      endSeconds: region.endSeconds,
      confidence: region.confidence,
    })),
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
