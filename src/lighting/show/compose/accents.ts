import type { AudioAnalysis, SongSection } from "@/audio/types";
import { detectBassDips } from "@/audio/analysis/bars";
import { rgb } from "@/core/math";
import { assignShowFixtureGroups } from "@/lighting/show/assignGroups";
import {
  beatTimesFromAnalysis,
  nearestBeatTime,
  sampleShowCurve,
} from "@/lighting/show/beatSync";
import { groupIds, ids, makeEffect } from "@/lighting/show/factory";
import { inferShowGenre } from "@/lighting/show/genre";
import { allowStrobes } from "@/lighting/show/genreSequences";
import { colorsForComposition, songPalette } from "@/lighting/show/compose/color";
import type { MusicalScore } from "@/lighting/show/score/features";
import type {
  LightingEffect,
  ShowGenerationSettings,
  ShowPhraseAccentRecord,
  ShowPhraseRecord,
} from "@/lighting/show/types";

export const MAX_STROBE_HZ = 10;
export const STROBE_COOLDOWN_SECONDS = 0.72;
export const ACCENT_COOLDOWN_SECONDS = 0.46;

interface AccentBudget {
  remaining: number;
  lastAccentAt: number;
  lastStrobeAt: number;
}

function sectionAt(
  sections: readonly SongSection[],
  timeSeconds: number,
): SongSection | undefined {
  return sections.find(
    (section) =>
      timeSeconds >= section.startSeconds && timeSeconds < section.endSeconds,
  );
}

function phraseAt(
  phrases: readonly ShowPhraseRecord[],
  timeSeconds: number,
): ShowPhraseRecord | undefined {
  return phrases.find(
    (phrase) =>
      timeSeconds >= phrase.startSeconds && timeSeconds < phrase.endSeconds,
  );
}

function litIds(
  effects: readonly LightingEffect[],
  timeSeconds: number,
): Set<string> {
  const lit = new Set<string>();
  for (const effect of effects) {
    if (
      timeSeconds < effect.startSeconds ||
      timeSeconds >= effect.startSeconds + effect.durationSeconds
    ) {
      continue;
    }
    if (
      effect.type === "position" ||
      effect.type === "trajectory" ||
      effect.type === "wash" ||
      effect.type === "chase" ||
      effect.type === "alternating" ||
      effect.type === "color-chase"
    ) {
      for (const id of effect.fixtureIds) {
        lit.add(id);
      }
    }
  }
  return lit;
}

function budgetFor(kind: SongSection["kind"] | undefined): number {
  if (kind === "drop") {
    return 3;
  }
  if (kind === "build-up") {
    return 2;
  }
  if (kind === "groove") {
    return 2;
  }
  return 1;
}

export function planAccentEffects(input: {
  analysis: AudioAnalysis;
  assignments: ReturnType<typeof assignShowFixtureGroups>;
  rng: () => number;
  settings: ShowGenerationSettings;
  lookEffects: LightingEffect[];
  phrases: ShowPhraseRecord[];
  score: MusicalScore;
  fingerprint: string;
}): { effects: LightingEffect[]; accentsByPhrase: Map<number, ShowPhraseAccentRecord[]> } {
  const effects: LightingEffect[] = [];
  const accentsByPhrase = new Map<number, ShowPhraseAccentRecord[]>();
  const record = (timeSeconds: number, kind: string, reason: string) => {
    const phrase = phraseAt(input.phrases, timeSeconds);
    if (!phrase) {
      return;
    }
    const list = accentsByPhrase.get(phrase.phraseIndex + Math.round(phrase.startSeconds * 1000)) ?? [];
    list.push({ timeSeconds, kind, reason });
    accentsByPhrase.set(phrase.phraseIndex + Math.round(phrase.startSeconds * 1000), list);
  };

  const beams = ids(input.assignments, ["rear-beams"]);
  const lasers = ids(input.assignments, ["lasers"]);
  const spots = ids(input.assignments, ["front-moving-heads"]);
  const washes = ids(input.assignments, ["wash"]);
  const strobes = ids(input.assignments, ["strobes"]);
  const blinders = ids(input.assignments, ["blinders"]);
  const bars = ids(input.assignments, ["led-bars", "led-strips"]);
  const genre = inferShowGenre(input.analysis);
  const palette = songPalette(genre, input.fingerprint, input.settings.seed);
  const beatTimes = beatTimesFromAnalysis(input.analysis);
  const beatPeriod =
    input.analysis.beatGrid.intervalSeconds > 0
      ? input.analysis.beatGrid.intervalSeconds
      : 0.5;
  const dropRanges = input.analysis.sections
    .filter((section) => section.kind === "drop")
    .map((section) => ({
      startSeconds: section.startSeconds,
      endSeconds: section.endSeconds,
    }));
  const musicEndSeconds =
    input.analysis.sections.find((section) => section.kind === "outro")
      ?.startSeconds ?? input.analysis.durationSeconds;
  const beatLow = beatTimes.map((beat) =>
    sampleShowCurve(input.analysis.lowFrequencyEnergy, beat),
  );
  const bassDips = detectBassDips({
    beats: beatTimes,
    beatLow,
    beatPeriod,
    musicEndSeconds,
    dropRanges,
  });
  const budgets = new Map<string, AccentBudget>();

  const budgetForTime = (timeSeconds: number): AccentBudget => {
    const phrase = phraseAt(input.phrases, timeSeconds);
    const key = phrase
      ? `${phrase.startSeconds}`
      : `${Math.floor(timeSeconds)}`;
    const existing = budgets.get(key);
    if (existing) {
      return existing;
    }
    const created = {
      remaining: budgetFor(sectionAt(input.analysis.sections, timeSeconds)?.kind),
      lastAccentAt: -10,
      lastStrobeAt: -10,
    };
    budgets.set(key, created);
    return created;
  };

  const canAccent = (timeSeconds: number, confidence: number) => {
    if (confidence < 0.55) {
      return false;
    }
    const budget = budgetForTime(timeSeconds);
    if (budget.remaining <= 0) {
      return false;
    }
    if (timeSeconds - budget.lastAccentAt < ACCENT_COOLDOWN_SECONDS) {
      return false;
    }
    return true;
  };

  const takeAccent = (timeSeconds: number) => {
    const budget = budgetForTime(timeSeconds);
    budget.remaining -= 1;
    budget.lastAccentAt = timeSeconds;
  };

  input.analysis.soundEvents
    .filter((event) => event.soundClass === "kick")
    .forEach((kick, kickIndex) => {
      const section = sectionAt(input.analysis.sections, kick.timeSeconds);
      if (!section || genre === "hiphop") {
        return;
      }
      if (!canAccent(kick.timeSeconds, kick.confidence)) {
        return;
      }
      const dropHit = section.kind === "drop";
      const downbeat = kickIndex % 4 === 0;
      const phrase = phraseAt(input.phrases, kick.timeSeconds);
      const strongPeak = (phrase?.features.peak ?? 0) > 0.72;
      if (!dropHit && !downbeat) {
        return;
      }
      if (!dropHit && kick.confidence < 0.68) {
        return;
      }
      if (dropHit && !downbeat && !(strongPeak && kickIndex % 8 === 0)) {
        return;
      }
      if (dropHit && kick.confidence < 0.62) {
        return;
      }
      const kickTime = nearestBeatTime(
        beatTimes,
        kick.timeSeconds,
        kick.timeSeconds - 0.08,
        kick.timeSeconds + 0.08,
      );
      const lit = litIds(input.lookEffects, kickTime + 0.01);
      const targets = (dropHit ? [...beams, ...spots] : beams).filter((id) =>
        lit.has(id),
      );
      if (targets.length === 0) {
        return;
      }
      const effect = makeEffect(
        input.rng,
        dropHit ? "pulse" : "impact",
        kickTime,
        dropHit ? 0.12 : 0.14,
        targets,
        groupIds(input.assignments, dropHit ? ["rear-beams", "front-moving-heads"] : ["rear-beams"]),
        input.settings,
        {
          intensity: 0.42 + kick.confidence * 0.28,
          color: dropHit ? palette.accent : palette.primary,
          fadeInSeconds: 0.01,
          fadeOutSeconds: 0.1,
        },
      );
      if (effect) {
        effects.push(effect);
        takeAccent(kickTime);
        record(
          kickTime,
          "kick",
          `Kick accent selected from confidence ${kick.confidence.toFixed(2)} in ${section.kind}.`,
        );
      }
      if (dropHit && downbeat && lasers.length > 0 && kick.confidence > 0.62) {
        const laserPulse = makeEffect(
          input.rng,
          "pulse",
          kickTime,
          0.12,
          lasers.filter((id) => lit.has(id)),
          groupIds(input.assignments, ["lasers"]),
          input.settings,
          {
            intensity: 0.62,
            color: palette.accent,
            fadeInSeconds: 0.01,
            fadeOutSeconds: 0.1,
          },
        );
        if (laserPulse) {
          effects.push(laserPulse);
        }
      }
    });

  input.analysis.soundEvents
    .filter((event) => event.soundClass === "snare")
    .forEach((snare) => {
      const section = sectionAt(input.analysis.sections, snare.timeSeconds);
      const beatIdx = input.analysis.beats.findIndex(
        (beat) => Math.abs(beat.timeSeconds - snare.timeSeconds) < 0.06,
      );
      const phase = beatIdx >= 0 ? beatIdx % 4 : -1;
      if (phase !== 1 && phase !== 3) {
        return;
      }
      if (!section || section.kind === "intro" || section.kind === "outro") {
        return;
      }
      if (!canAccent(snare.timeSeconds, snare.confidence) || snare.confidence < 0.62) {
        return;
      }
      const snareTime = nearestBeatTime(
        beatTimes,
        snare.timeSeconds,
        snare.timeSeconds - 0.08,
        snare.timeSeconds + 0.08,
      );
      const lit = litIds(input.lookEffects, snareTime + 0.01);
      const targets = spots.filter((id) => lit.has(id));
      const effect = makeEffect(
        input.rng,
        "pulse",
        snareTime,
        0.1,
        targets,
        groupIds(input.assignments, ["front-moving-heads"]),
        input.settings,
        {
          intensity: 0.38 + snare.confidence * 0.2,
          color: palette.accent,
          fadeInSeconds: 0.01,
          fadeOutSeconds: 0.08,
        },
      );
      if (effect) {
        effects.push(effect);
        takeAccent(snareTime);
        record(snareTime, "snare", "Backbeat snare accent on lit front spots.");
      }
    });

  bassDips.forEach((dip) => {
    const dipDuration = Math.max(0.05, dip.endSeconds - dip.startSeconds);
    const blackout = makeEffect(
      input.rng,
      "blackout",
      dip.startSeconds,
      Math.min(0.14, dipDuration * 0.55),
      [...beams, ...spots, ...bars, ...blinders, ...strobes, ...lasers],
      [],
      input.settings,
      { intensity: 1, fadeInSeconds: 0.01, fadeOutSeconds: 0.01 },
    );
    const flash = makeEffect(
      input.rng,
      dip.kind === "pre-drop" ? "blinder-hit" : "impact",
      dip.endSeconds,
      dip.kind === "pre-drop" ? 0.2 : 0.26,
      dip.kind === "pre-drop" ? [...blinders, ...beams] : [...beams, ...blinders],
      groupIds(input.assignments, ["blinders", "rear-beams"]),
      input.settings,
      {
        intensity: 1,
        color: palette.primary,
        fadeInSeconds: 0.01,
        fadeOutSeconds: 0.08,
      },
    );
    if (blackout) {
      effects.push(blackout);
      record(dip.startSeconds, "blackout", "Bass dip creates a short blackout.");
    }
    if (flash) {
      effects.push(flash);
    }
  });

  input.analysis.sections
    .filter((section) => section.kind === "drop")
    .forEach((section) => {
      const hits = input.analysis.beats.filter(
        (beat) =>
          beat.timeSeconds >= section.startSeconds &&
          beat.timeSeconds < section.endSeconds &&
          beat.index % 8 === 0,
      );
      hits.forEach((beat) => {
        const blinder = makeEffect(
          input.rng,
          "blinder-hit",
          beat.timeSeconds,
          0.2,
          blinders,
          groupIds(input.assignments, ["blinders"]),
          input.settings,
          {
            intensity: 0.88,
            color: palette.white,
            fadeInSeconds: 0.01,
          },
        );
        if (blinder) {
          effects.push(blinder);
          record(beat.timeSeconds, "blinder", "Every two bars on the drop, not every kick.");
        }
      });
    });

  const strobeGroupIds = groupIds(input.assignments, [
    "rear-beams",
    "front-moving-heads",
    "wash",
    "strobes",
  ]);
  input.analysis.beats.forEach((beat) => {
    const section = sectionAt(input.analysis.sections, beat.timeSeconds);
    if (!section || !allowStrobes(genre, section.kind)) {
      return;
    }
    const duration = Math.max(0.05, section.endSeconds - section.startSeconds);
    const progress = Math.min(
      1,
      Math.max(0, (beat.timeSeconds - section.startSeconds) / duration),
    );
    const phrase = phraseAt(input.phrases, beat.timeSeconds);
    const budget = budgetForTime(beat.timeSeconds);
    if (section.kind === "build-up" && progress < 0.72) {
      return;
    }
    if (genre === "hiphop" && beat.index % 4 !== 1 && beat.index % 4 !== 3) {
      return;
    }
    const selected =
      section.kind === "drop"
        ? beat.index % 8 === 0 || (phrase?.features.peak ?? 0) > 0.86 && beat.index % 4 === 0
        : beat.index % 4 === 0;
    if (!selected) {
      return;
    }
    if (beat.timeSeconds - budget.lastStrobeAt < STROBE_COOLDOWN_SECONDS) {
      return;
    }
    if (input.settings.strobeAmount < 0.02) {
      return;
    }
    const strobeHz = Math.min(
      MAX_STROBE_HZ,
      section.kind === "build-up" ? 4 : 8,
    );
    const strobe = makeEffect(
      input.rng,
      "strobe-burst",
      beat.timeSeconds,
      Math.max(0.12, Math.min(0.22, beatPeriod * 0.42)),
      [...beams, ...spots, ...washes, ...strobes],
      strobeGroupIds,
      input.settings,
      {
        name: "selected strobe",
        intensity: 1,
        speed: strobeHz,
        fadeInSeconds: 0.008,
        fadeOutSeconds: 0.02,
      },
    );
    if (strobe) {
      effects.push(strobe);
      budget.lastStrobeAt = beat.timeSeconds;
      record(
        beat.timeSeconds,
        "strobe",
        `Deliberate strobe at ${strobeHz} Hz after cooldown.`,
      );
    }
  });

  input.analysis.vocalRegions.forEach((region) => {
    if (region.endSeconds - region.startSeconds < 0.35 || region.confidence < 0.4) {
      return;
    }
    const duration = Math.min(0.9, region.endSeconds - region.startSeconds);
    const colors = colorsForComposition({
      genre,
      fingerprint: input.fingerprint,
      seed: input.settings.seed,
      kind: "verse",
      feel: {
        energy: 0.4,
        low: 0.3,
        flux: 0.2,
        vocal: 0.8,
        kickRate: 0.2,
        hatRate: 0.1,
        snareRate: 0.1,
        density: 0.3,
        energySlope: 0,
        energyVariance: 0.1,
        lowChange: 0,
        rhythmicDensity: 0.2,
        transientDensity: 0.2,
        peak: 0.4,
        novelty: 0.1,
        shape: "steady",
      },
      progress: 0.4,
      phraseIndex: 0,
    });
    const spotCue = makeEffect(
      input.rng,
      "pulse",
      region.startSeconds,
      duration,
      [...spots, ...washes],
      groupIds(input.assignments, ["front-moving-heads", "wash"]),
      input.settings,
      {
        intensity: 0.38 + region.confidence * 0.22,
        color: colors.secondary,
        fadeInSeconds: 0.08,
        fadeOutSeconds: 0.18,
      },
    );
    if (spotCue) {
      effects.push(spotCue);
      record(region.startSeconds, "vocal", "Vocal region lifts spots and washes.");
    }
  });

  return { effects, accentsByPhrase };
}

export function overlappingStrobeRate(effects: readonly LightingEffect[], timeSeconds: number): number {
  return effects
    .filter(
      (effect) =>
        effect.type === "strobe-burst" &&
        timeSeconds >= effect.startSeconds &&
        timeSeconds < effect.startSeconds + effect.durationSeconds,
    )
    .reduce((max, effect) => Math.max(max, effect.speed), 0);
}

export { rgb };
