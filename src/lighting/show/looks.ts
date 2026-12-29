import type { AudioAnalysis, SongSection } from "@/audio/types";
import { clamp01 } from "@/core/math";
import { assignShowFixtureGroups } from "@/lighting/show/assignGroups";
import {
  cyclesPerSecond,
  nearestBeatTime,
  phraseBeatCount,
  phrasesForSection,
} from "@/lighting/show/beatSync";
import {
  cueForPhrase,
  resolveLayerColor,
  showStyleFor,
  sliceFixturesByPosition,
  songLookKey,
  type PhraseAction,
  type PhraseCue,
} from "@/lighting/show/choreography";
import { groupIds, ids, makeEffect } from "@/lighting/show/factory";
import { inferShowGenre, paletteForGenre } from "@/lighting/show/genre";
import { measurePhraseFeel } from "@/lighting/show/phraseFeel";
import { phaseForLook } from "@/lighting/show/positions";
import type { LookWindow, ProgrammedLooks } from "@/lighting/show/rigCue";
import type {
  LightingEffect,
  ShowGenerationSettings,
} from "@/lighting/show/types";
import type { Fixture } from "@/lighting/types";

function pushEffect(
  effects: LightingEffect[],
  effect: LightingEffect | null,
): void {
  if (effect) {
    effects.push(effect);
  }
}

function fadeForSection(kind: SongSection["kind"], first: boolean): number {
  if (!first) {
    return kind === "drop" || kind === "fake-drop" ? 0.18 : 0.55;
  }
  if (kind === "intro" || kind === "outro") {
    return 1.1;
  }
  if (kind === "drop" || kind === "fake-drop") {
    return 0.12;
  }
  if (kind === "build-up") {
    return 0.4;
  }
  return 0.75;
}

export function programSectionLooks(
  section: SongSection,
  analysis: AudioAnalysis,
  assignments: ReturnType<typeof assignShowFixtureGroups>,
  rng: () => number,
  settings: ShowGenerationSettings,
  beatTimes: number[],
  fixtures: readonly Fixture[],
): ProgrammedLooks {
  const effects: LightingEffect[] = [];
  const windows: LookWindow[] = [];
  const duration = Math.max(0.05, section.endSeconds - section.startSeconds);
  const beams = ids(assignments, ["rear-beams"]);
  const spots = ids(assignments, ["front-moving-heads"]);
  const washes = ids(assignments, ["wash"]);
  const lasers = ids(assignments, ["lasers"]);
  const bars = ids(assignments, ["led-bars", "led-strips"]);
  const blinders = ids(assignments, ["blinders"]);
  const strobes = ids(assignments, ["strobes"]);
  const bpm = analysis.bpm > 0 ? analysis.bpm : 120;
  const showGenre = inferShowGenre(analysis);
  const style = showStyleFor(showGenre, settings.seed);
  const songKey = songLookKey({
    bpm,
    durationSeconds: analysis.durationSeconds,
    sectionCount: analysis.sections.length,
  });
  const dropIndex = analysis.sections
    .filter((entry) => entry.kind === "drop")
    .findIndex(
      (entry) =>
        section.startSeconds >= entry.startSeconds - 0.05 &&
        section.startSeconds < entry.endSeconds,
    );
  const palette = paletteForGenre(
    showGenre,
    Math.floor(settings.seed + dropIndex * 11 + section.startSeconds + songKey),
  );
  const phrases = phrasesForSection(
    section,
    beatTimes,
    section.kind === "build-up" ? 4 : phraseBeatCount(showGenre),
  );
  let previousBeamMove: PhraseAction | undefined;
  let previousLookName: string | undefined;

  if (section.kind === "fake-drop") {
    const hitAt = nearestBeatTime(
      beatTimes,
      section.startSeconds + 0.05,
      section.startSeconds,
      section.endSeconds,
    );
    pushEffect(
      effects,
      makeEffect(
        rng,
        "blackout",
        section.startSeconds,
        Math.min(0.18, duration * 0.25),
        [
          ...beams,
          ...spots,
          ...washes,
          ...lasers,
          ...bars,
          ...blinders,
          ...strobes,
        ],
        [],
        settings,
        {
          intensity: 1,
          fadeInSeconds: 0.01,
          fadeOutSeconds: 0.01,
        },
      ),
    );
    pushEffect(
      effects,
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
    const feel = measurePhraseFeel(
      analysis,
      phrase.startSeconds,
      phrase.endSeconds,
    );
    const phraseAnchor =
      section.kind === "build-up"
        ? (phrase.startSeconds + phrase.endSeconds) / 2
        : phrase.startSeconds;
    const progress =
      duration <= 0
        ? 0
        : clamp01((phraseAnchor - section.startSeconds) / duration);
    const cue = cueForPhrase({
      kind: section.kind,
      feel,
      palette,
      seed: settings.seed,
      phraseIndex: phrase.index,
      sectionStart: section.startSeconds,
      progress,
      previousBeamMove,
      previousLookName,
      genre: showGenre,
      style,
      songKey,
    });
    previousBeamMove = cue.beamAction;
    previousLookName = cue.name;
    windows.push({
      startSeconds: phrase.startSeconds,
      endSeconds: phrase.endSeconds,
      cue,
    });
    const fade = fadeForSection(section.kind, phrase.index === 0);
    const fadeOut =
      phrase.index === phrases.length - 1
        ? section.kind === "outro"
          ? 1.3
          : section.kind === "drop" ||
              section.kind === "build-up" ||
              section.kind === "fake-drop"
            ? 0.12
            : 0.7
        : fade;

    programRigPhrase({
      effects,
      rng,
      settings,
      start: phrase.startSeconds,
      length,
      fade,
      fadeOut,
      cue,
      fixtures,
      beams,
      spots,
      washes,
      lasers,
      bars,
      assignments,
      bpm,
    });
  });

  if (
    section.kind === "build-up" &&
    (showGenre === "edm" || showGenre === "hardstyle")
  ) {
    pushEffect(
      effects,
      makeEffect(
        rng,
        "blackout",
        Math.max(section.startSeconds, section.endSeconds - 0.22),
        0.22,
        [
          ...beams,
          ...spots,
          ...washes,
          ...lasers,
          ...bars,
          ...blinders,
          ...strobes,
        ],
        [],
        settings,
        {
          intensity: 1,
          fadeInSeconds: 0.01,
          fadeOutSeconds: 0.01,
        },
      ),
    );
  }

  if (section.kind === "drop") {
    const colors =
      windows[0]?.cue.colors ??
      cueForPhrase({
        kind: section.kind,
        feel: measurePhraseFeel(
          analysis,
          section.startSeconds,
          Math.min(section.endSeconds, section.startSeconds + 1),
        ),
        palette,
        seed: settings.seed,
        phraseIndex: 0,
        sectionStart: section.startSeconds,
        progress: 0,
        genre: showGenre,
        style,
        songKey,
      }).colors;
    pushEffect(
      effects,
      makeEffect(
        rng,
        "blinder-hit",
        section.startSeconds,
        0.28,
        blinders,
        groupIds(assignments, ["blinders"]),
        settings,
        {
          intensity: 1,
          fadeInSeconds: 0.01,
          fadeOutSeconds: 0.14,
          color: colors.color,
        },
      ),
    );
    pushEffect(
      effects,
      makeEffect(
        rng,
        "impact",
        section.startSeconds,
        0.42,
        [...beams, ...blinders],
        groupIds(assignments, ["rear-beams", "blinders"]),
        settings,
        {
          intensity: 1,
          color: colors.color,
          secondaryColor: colors.secondary,
        },
      ),
    );
  }

  return { effects, windows };
}

function programRigPhrase(input: {
  effects: LightingEffect[];
  rng: () => number;
  settings: ShowGenerationSettings;
  start: number;
  length: number;
  fade: number;
  fadeOut: number;
  cue: PhraseCue;
  fixtures: readonly Fixture[];
  beams: string[];
  spots: string[];
  washes: string[];
  lasers: string[];
  bars: string[];
  assignments: ReturnType<typeof assignShowFixtureGroups>;
  bpm: number;
}): void {
  const liveBeams = input.cue.cast.beams
    ? sliceFixturesByPosition(input.fixtures, input.beams, input.cue.beamSlice)
    : [];
  const liveSpots = input.cue.cast.spots
    ? sliceFixturesByPosition(input.fixtures, input.spots, input.cue.spotSlice)
    : [];
  const liveWashes = input.cue.cast.washes
    ? sliceFixturesByPosition(input.fixtures, input.washes, input.cue.washSlice)
    : [];

  programMoverLayer({
    ...input,
    fixtureIds: liveBeams,
    groups: groupIds(input.assignments, ["rear-beams"]),
    look: input.cue.beamLook,
    action: input.cue.beamAction,
    color: input.cue.colors.color,
    secondary: input.cue.colors.secondary,
    intensity: input.cue.beamIntensity,
    role: "beams",
  });
  programMoverLayer({
    ...input,
    fixtureIds: liveSpots,
    groups: groupIds(input.assignments, ["front-moving-heads"]),
    look: input.cue.spotLook,
    action: input.cue.spotAction,
    color: resolveLayerColor("amber", input.cue.colors),
    secondary: input.cue.colors.accent,
    intensity: input.cue.spotIntensity,
    role: "spots",
  });
  programMoverLayer({
    ...input,
    fixtureIds: liveWashes,
    groups: groupIds(input.assignments, ["wash"]),
    look: input.cue.washLook,
    action: input.cue.washAction,
    color: input.cue.colors.wash,
    secondary: input.cue.colors.color,
    intensity: input.cue.washIntensity,
    role: "washes",
  });
  if (input.lasers.length > 0 && input.cue.cast.lasers) {
    programMoverLayer({
      ...input,
      fixtureIds: input.lasers,
      groups: groupIds(input.assignments, ["lasers"]),
      look: input.cue.laserLook,
      action: input.cue.laserAction,
      color: input.cue.colors.accent,
      secondary: input.cue.colors.color,
      intensity: input.cue.laserIntensity,
      role: "lasers",
    });
  }
  if (input.cue.cast.bars && input.bars.length > 0) {
    programBars(input);
  }
}

function programMoverLayer(input: {
  effects: LightingEffect[];
  rng: () => number;
  settings: ShowGenerationSettings;
  start: number;
  length: number;
  fade: number;
  fadeOut: number;
  cue: PhraseCue;
  fixtureIds: string[];
  groups: string[];
  look: PhraseCue["beamLook"];
  action: PhraseAction;
  color: PhraseCue["colors"]["color"];
  secondary: PhraseCue["colors"]["secondary"];
  intensity: number;
  bpm: number;
  role: string;
}): void {
  if (input.fixtureIds.length === 0) {
    return;
  }
  pushEffect(
    input.effects,
    makeEffect(
      input.rng,
      "position",
      input.start,
      input.length,
      input.fixtureIds,
      input.groups,
      input.settings,
      {
        name: `${input.cue.name} ${input.role}`,
        intensity: input.intensity,
        phase: phaseForLook(input.look),
        color: input.color,
        secondaryColor: input.secondary,
        fadeInSeconds: input.fade,
        fadeOutSeconds: input.fadeOut,
        direction: 1,
      },
    ),
  );
  if (input.action === "hold") {
    return;
  }
  pushEffect(
    input.effects,
    makeEffect(
      input.rng,
      input.action,
      input.start,
      input.length,
      input.fixtureIds,
      input.groups,
      input.settings,
      {
        name: `${input.cue.name} ${input.role} ${input.action}`,
        intensity: input.intensity,
        speed: cyclesPerSecond(input.bpm, input.cue.moveBeats),
        amplitude: input.cue.amplitude,
        color: input.color,
        secondaryColor: input.secondary,
        fadeInSeconds: Math.min(0.2, input.fade),
        fadeOutSeconds: Math.min(0.16, input.fadeOut),
        spread: input.cue.spread,
        transition: input.cue.transition,
        beatWidth: input.cue.moveBeats,
        direction: 1,
      },
    ),
  );
}

function programBars(input: {
  effects: LightingEffect[];
  rng: () => number;
  settings: ShowGenerationSettings;
  start: number;
  length: number;
  cue: PhraseCue;
  bars: string[];
  assignments: ReturnType<typeof assignShowFixtureGroups>;
  bpm: number;
}): void {
  const type =
    input.cue.barPattern === "wash"
      ? "wash"
      : input.cue.barPattern === "alternating"
        ? "alternating"
        : input.cue.barPattern === "chase"
          ? "chase"
          : "color-chase";
  pushEffect(
    input.effects,
    makeEffect(
      input.rng,
      type,
      input.start,
      input.length,
      input.bars,
      groupIds(input.assignments, ["led-bars", "led-strips"]),
      input.settings,
      {
        name: `${input.cue.name} bars`,
        intensity: input.cue.barIntensity,
        speed: cyclesPerSecond(input.bpm, input.cue.barBeats),
        color: input.cue.colors.color,
        secondaryColor: input.cue.colors.secondary,
        spread: input.cue.spread,
        transition: input.cue.transition,
        beatWidth: input.cue.barBeats,
        direction: 1,
      },
    ),
  );
}
