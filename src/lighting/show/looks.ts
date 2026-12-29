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
  sliceFixtureIds,
  type PhraseAction,
  type PhraseCue,
} from "@/lighting/show/choreography";
import { groupIds, ids, makeEffect } from "@/lighting/show/factory";
import { inferShowGenre, paletteForGenre } from "@/lighting/show/genre";
import {
  applyGenreSequenceRules,
  phaserDefaultsForGenre,
} from "@/lighting/show/genreSequences";
import { measurePhraseFeel } from "@/lighting/show/phraseFeel";
import { phaseForLook } from "@/lighting/show/positions";
import type {
  LightingEffect,
  ShowGenerationSettings,
} from "@/lighting/show/types";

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
): LightingEffect[] {
  const effects: LightingEffect[] = [];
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
  const dropIndex = analysis.sections
    .filter((entry) => entry.kind === "drop")
    .findIndex(
      (entry) =>
        section.startSeconds >= entry.startSeconds - 0.05 &&
        section.startSeconds < entry.endSeconds,
    );
  const palette = paletteForGenre(
    showGenre,
    Math.floor(settings.seed + dropIndex * 11 + section.startSeconds),
  );
  const phrases = phrasesForSection(
    section,
    beatTimes,
    section.kind === "build-up" ? 4 : phraseBeatCount(showGenre),
  );
  const phaserDefaults = phaserDefaultsForGenre(showGenre);
  let previousBeamMove: PhraseAction | undefined;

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
    const rawCue = cueForPhrase({
      kind: section.kind,
      feel,
      palette,
      seed: settings.seed,
      phraseIndex: phrase.index,
      sectionStart: section.startSeconds,
      progress,
      previousBeamMove,
    });
    const phraseBars =
      section.kind === "build-up" ? 4 : phraseBeatCount(showGenre);
    const cue = applyGenreSequenceRules(
      showGenre,
      section.kind,
      rawCue,
      phraseBars,
    );
    previousBeamMove = cue.beamAction;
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
    const liveBeams = cue.cast.beams
      ? sliceFixtureIds(beams, cue.beamSlice)
      : [];
    const liveSpots = cue.cast.spots
      ? sliceFixtureIds(spots, cue.spotSlice)
      : [];
    const liveWashes = cue.cast.washes
      ? sliceFixtureIds(washes, cue.washSlice)
      : [];

    if (liveBeams.length > 0) {
      programGroupLook({
        effects,
        rng,
        settings,
        start: phrase.startSeconds,
        length,
        fade,
        fadeOut,
        cue,
        fixtureIds: liveBeams,
        groups: groupIds(assignments, ["rear-beams"]),
        look: cue.beamLook,
        action: cue.beamAction,
        color: cue.colors.color,
        secondary: cue.colors.secondary,
        intensity: cue.beamIntensity,
        bpm,
        phaserDefaults,
      });
    }
    if (liveSpots.length > 0) {
      programGroupLook({
        effects,
        rng,
        settings,
        start: phrase.startSeconds,
        length,
        fade,
        fadeOut,
        cue,
        fixtureIds: liveSpots,
        groups: groupIds(assignments, ["front-moving-heads"]),
        look: cue.spotLook,
        action: cue.spotAction,
        color: cue.colors.secondary,
        secondary: cue.colors.accent,
        intensity: cue.spotIntensity,
        bpm,
        phaserDefaults,
      });
    }
    if (liveWashes.length > 0) {
      programGroupLook({
        effects,
        rng,
        settings,
        start: phrase.startSeconds,
        length,
        fade,
        fadeOut,
        cue,
        fixtureIds: liveWashes,
        groups: groupIds(assignments, ["wash"]),
        look: cue.washLook,
        action: cue.washAction,
        color: cue.colors.wash,
        secondary: cue.colors.color,
        intensity: cue.washIntensity,
        bpm,
        phaserDefaults,
      });
    }
    if (lasers.length > 0 && cue.cast.lasers) {
      programGroupLook({
        effects,
        rng,
        settings,
        start: phrase.startSeconds,
        length,
        fade,
        fadeOut,
        cue,
        fixtureIds: lasers,
        groups: groupIds(assignments, ["lasers"]),
        look: cue.laserLook,
        action: cue.laserAction,
        color: cue.colors.accent,
        secondary: cue.colors.color,
        intensity: cue.laserIntensity,
        bpm,
        phaserDefaults,
      });
    }

    if (cue.cast.bars && bars.length > 0) {
      programBars({
        effects,
        rng,
        settings,
        start: phrase.startSeconds,
        length,
        cue,
        bars,
        groups: groupIds(assignments, ["led-bars", "led-strips"]),
        bpm,
      });
    }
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
    const colors = cueForPhrase({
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

  return effects;
}

function programGroupLook(input: {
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
  phaserDefaults: ReturnType<typeof phaserDefaultsForGenre>;
}): void {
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
        name: `position ${input.look}`,
        intensity: input.intensity,
        phase: phaseForLook(input.look),
        color: input.color,
        secondaryColor: input.secondary,
        fadeInSeconds: input.fade,
        fadeOutSeconds: input.fadeOut,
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
        intensity: input.intensity,
        speed: cyclesPerSecond(input.bpm, input.cue.moveBeats),
        amplitude: input.cue.amplitude,
        color: input.color,
        secondaryColor: input.secondary,
        fadeInSeconds: Math.min(0.2, input.fade),
        fadeOutSeconds: Math.min(0.16, input.fadeOut),
        spread: input.phaserDefaults.spread,
        transition: input.phaserDefaults.transition,
        beatWidth: input.phaserDefaults.widthBeats,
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
  groups: string[];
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
      input.groups,
      input.settings,
      {
        intensity: input.cue.barIntensity,
        speed: cyclesPerSecond(input.bpm, input.cue.barBeats),
        color: input.cue.colors.color,
        secondaryColor: input.cue.colors.secondary,
      },
    ),
  );
}
