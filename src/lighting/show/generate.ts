import { detectBassDips } from "@/audio/analysis/bars";
import { inferShowGenre } from "@/lighting/show/genre";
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
import { programSectionLooks } from "@/lighting/show/looks";
import { createSeededRng } from "@/lighting/show/rng";
import {
  SHOW_SCHEMA_VERSION,
  type GeneratedLightingShow,
  type LightingEffect,
  type ShowGenerationSettings,
  type ShowSectionFeel,
} from "@/lighting/show/types";
import type { Fixture, FixtureGroup } from "@/lighting/types";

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
    analysis.sections.find((section) => section.kind === "outro")?.startSeconds ??
    analysis.durationSeconds;
  const showGenre = inferShowGenre(analysis);
  const bassDips = detectBassDips({
    beats: beatTimes,
    beatLow,
    beatPeriod,
    musicEndSeconds,
    dropRanges,
  });
  let lastSnarePulse = -1;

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
    const dropHit = section?.kind === "drop" || section?.kind === "fake-drop";
    const buildupHit = section?.kind === "build-up";
    if (quiet || section?.kind === "verse" || section?.kind === "melodic") {
      return;
    }
    const kickTime = nearestBeatTime(
      beatTimes,
      kick.timeSeconds,
      kick.timeSeconds - 0.08,
      kick.timeSeconds + 0.08,
    );
    const targets = dropHit ? beams : buildupHit ? beams : bars;
    const effect = makeEffect(
      rng,
      dropHit ? "pulse" : "impact",
      kickTime,
      dropHit ? 0.1 : 0.16,
      targets,
      groupIds(
        assignments,
        dropHit ? ["rear-beams"] : buildupHit ? ["rear-beams"] : ["led-bars"],
      ),
      settings,
      {
        intensity:
          (dropHit ? 0.68 : buildupHit ? 0.58 : 0.42) + kick.confidence * 0.22,
        color: rgb(1, 0.85, 0.4),
        fadeInSeconds: 0.01,
        fadeOutSeconds: 0.1,
      },
    );
    if (effect) {
      effects.push(effect);
    }
  });

  snares.forEach((snare) => {
    const section = analysis.sections.find(
      (entry) =>
        snare.timeSeconds >= entry.startSeconds &&
        snare.timeSeconds < entry.endSeconds,
    );
    if (section?.kind !== "drop" && section?.kind !== "build-up") {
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
      [...beams, ...spots, ...bars, ...blinders, ...strobes],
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
      { intensity: 1, fadeInSeconds: 0.01, fadeOutSeconds: 0.08 },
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
        const blinder = makeEffect(
          rng,
          "blinder-hit",
          beat.timeSeconds,
          0.16,
          blinders,
          groupIds(assignments, ["blinders"]),
          settings,
          {
            intensity: 0.72,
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

  const lasers = ids(assignments, ["lasers"]);
  analysis.sections
    .filter((section) => section.kind === "drop")
    .forEach((section, dropIndex) => {
      if (lasers.length === 0) {
        return;
      }
      const laserStart =
        section.startSeconds +
        (section.endSeconds - section.startSeconds) * 0.08;
      const laserDuration =
        section.endSeconds - laserStart - (dropIndex === 0 ? 0.4 : 0.2);
      if (laserDuration < 0.5) {
        return;
      }
      const tunnel = makeEffect(
        rng,
        showGenre === "techno" ? "sweep" : "wave",
        laserStart,
        laserDuration,
        lasers,
        groupIds(assignments, ["lasers"]),
        settings,
        {
          intensity: showGenre === "edm" && dropIndex > 0 ? 0.92 : 1,
          speed: cyclesPerSecond(
            analysis.bpm,
            showGenre === "hardstyle" ? 2 : 4,
          ),
          color:
            showGenre === "techno"
              ? rgb(0.9, 0.12, 0.28)
              : rgb(0.35, 0.85, 1),
          secondaryColor: rgb(0.95, 0.95, 1),
          fadeInSeconds: dropIndex === 0 ? 0.08 : 0.14,
          fadeOutSeconds: 0.18,
        },
      );
      if (tunnel) {
        effects.push(tunnel);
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
      programSectionLooks(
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
