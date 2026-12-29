import type { AudioAnalysis, SongSection } from "@/audio/types";
import { clamp01 } from "@/core/math";
import { assignShowFixtureGroups } from "@/lighting/show/assignGroups";
import {
  beatTimesFromAnalysis,
  cyclesPerSecond,
  nearestBeatTime,
} from "@/lighting/show/beatSync";
import { planAccentEffects } from "@/lighting/show/compose/accents";
import { colorsForComposition } from "@/lighting/show/compose/color";
import {
  composePhraseCue,
  varyRepeatedCue,
  type ProceduralCue,
} from "@/lighting/show/compose/cues";
import {
  developMotif,
  phraseSimilarity,
  type MotifState,
} from "@/lighting/show/compose/motifs";
import { adaptivePhrasesForSection } from "@/lighting/show/compose/phrases";
import {
  assignGroupRoles,
  sliceIdsByRegion,
} from "@/lighting/show/compose/spatial";
import { groupIds, ids, makeEffect } from "@/lighting/show/factory";
import { inferShowGenre } from "@/lighting/show/genre";
import {
  completePhraseFeel,
  measurePhraseFeel,
  scoreForAnalysis,
} from "@/lighting/show/phraseFeel";
import { phaseForLook } from "@/lighting/show/positions";
import type { LookWindow, PhraseAction } from "@/lighting/show/rigCue";
import { createSeededRng } from "@/lighting/show/rng";
import {
  songFingerprint,
  songFingerprintKey,
} from "@/lighting/show/score/fingerprint";
import { fnv1a32, hashToUnit } from "@/lighting/show/score/hash";
import type {
  LightingEffect,
  MotionTrajectory,
  ShowGenerationSettings,
  ShowPhraseRecord,
  TrajectoryKind,
} from "@/lighting/show/types";
import type { Fixture, FixtureGroup } from "@/lighting/types";

export interface ComposedShow {
  fingerprint: string;
  effects: LightingEffect[];
  windows: LookWindow[];
  phrases: ShowPhraseRecord[];
}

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

function contrastingLook(
  look: ProceduralCue["beamLook"],
  spatialMode: ProceduralCue["spatialMode"],
): ProceduralCue["beamLook"] {
  if (spatialMode === "converge") {
    return "center";
  }
  if (spatialMode === "diverge") {
    return "fan";
  }
  if (look === "aerial") {
    return "fan";
  }
  if (look === "fan") {
    return "cross";
  }
  if (look === "cross") {
    return "aerial";
  }
  if (look === "audience") {
    return "center";
  }
  return "fan";
}

function trajectoryForLayer(input: {
  cue: ProceduralCue;
  look: ProceduralCue["beamLook"];
  targetLook: ProceduralCue["beamLook"];
  seed: number;
  phraseIndex: number;
  role: string;
  lengthSeconds: number;
  bpm: number;
}): MotionTrajectory {
  const seedUnit = hashToUnit(
    fnv1a32(
      `${input.seed}:${input.phraseIndex}:${input.role}:${input.cue.spatialMode}`,
    ),
  );
  const beatPeriod = 60 / Math.max(60, input.bpm);
  const cycleSeconds = Math.max(
    0.9,
    beatPeriod * Math.max(2, input.cue.moveBeats),
  );
  return {
    kind: input.cue.trajectoryKind,
    spatialMode: input.cue.spatialMode,
    look: input.look,
    targetLook:
      input.targetLook === input.look
        ? contrastingLook(input.look, input.cue.spatialMode)
        : input.targetLook,
    amplitude: input.cue.amplitude,
    cycles: Math.max(1, input.lengthSeconds / cycleSeconds),
    holdRatio: input.cue.scene === "drop" ? 0.12 : 0.08,
    ease: input.cue.scene === "build" ? "ease-in-out" : "sine",
    panOffset: 0,
    tiltOffset: 0,
    phaseOffset: seedUnit,
    seed: input.seed + input.phraseIndex * 17,
  };
}

function programMoverLayer(input: {
  effects: LightingEffect[];
  rng: () => number;
  settings: ShowGenerationSettings;
  start: number;
  length: number;
  fade: number;
  fadeOut: number;
  cue: ProceduralCue;
  fixtureIds: string[];
  groups: string[];
  look: ProceduralCue["beamLook"];
  action: PhraseAction;
  color: ProceduralCue["colors"]["color"];
  secondary: ProceduralCue["colors"]["secondary"];
  intensity: number;
  bpm: number;
  role: string;
  seed: number;
  phraseIndex: number;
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
  const trajectory = trajectoryForLayer({
    cue: input.cue,
    look: input.look,
    targetLook: contrastingLook(input.look, input.cue.spatialMode),
    seed: input.seed,
    phraseIndex: input.phraseIndex,
    role: input.role,
    lengthSeconds: input.length,
    bpm: input.bpm,
  });
  pushEffect(
    input.effects,
    makeEffect(
      input.rng,
      "trajectory",
      input.start,
      input.length,
      input.fixtureIds,
      input.groups,
      input.settings,
      {
        name: `${input.cue.name} ${input.role} ${trajectory.kind}`,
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
        trajectory,
      },
    ),
  );
  if (input.action === "chase" || input.action === "alternating") {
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
}

export function composeLightingShow(input: {
  analysis: AudioAnalysis;
  fixtures: readonly Fixture[];
  groups: readonly FixtureGroup[];
  settings: ShowGenerationSettings;
}): ComposedShow {
  const score = scoreForAnalysis(input.analysis);
  const fingerprint = songFingerprint(input.analysis, score);
  const identity =
    songFingerprintKey(fingerprint) ^ (input.settings.seed * 0x9e3779b9);
  const rng = createSeededRng(identity >>> 0);
  const assignments = assignShowFixtureGroups(input.fixtures, input.groups);
  const beatTimes = beatTimesFromAnalysis(input.analysis);
  const genre = inferShowGenre(input.analysis);
  const beams = ids(assignments, ["rear-beams"]);
  const spots = ids(assignments, ["front-moving-heads"]);
  const washes = ids(assignments, ["wash"]);
  const lasers = ids(assignments, ["lasers"]);
  const bars = ids(assignments, ["led-bars", "led-strips"]);
  const blinders = ids(assignments, ["blinders"]);
  const strobes = ids(assignments, ["strobes"]);
  const bpm = input.analysis.bpm > 0 ? input.analysis.bpm : 120;
  const effects: LightingEffect[] = [];
  const windows: LookWindow[] = [];
  const phrases: ShowPhraseRecord[] = [];
  let previousCue: ProceduralCue | undefined;
  let previousRecord:
    | (ShowPhraseRecord & {
        spatialMode?: ProceduralCue["spatialMode"];
        trajectoryKind?: TrajectoryKind;
      })
    | undefined;
  let motif: MotifState | null = null;
  let dropCount = 0;
  let phraseSerial = 0;

  for (const section of input.analysis.sections) {
    const duration = Math.max(0.05, section.endSeconds - section.startSeconds);
    const sectionFeel = measurePhraseFeel(
      input.analysis,
      section.startSeconds,
      section.endSeconds,
    );
    const sectionPhrases = adaptivePhrasesForSection(
      section,
      beatTimes,
      score,
      genre,
      sectionFeel,
    );
    if (section.kind === "drop") {
      motif = developMotif(
        motif,
        dropCount,
        hashToUnit(fnv1a32(`${fingerprint}:${dropCount}`)),
      );
      dropCount += 1;
    }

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
          input.settings,
          { intensity: 1, fadeInSeconds: 0.01, fadeOutSeconds: 0.01 },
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
          input.settings,
          { intensity: 1 },
        ),
      );
    }

    sectionPhrases.forEach((phrase) => {
      const length = Math.max(0.05, phrase.endSeconds - phrase.startSeconds);
      const feel = measurePhraseFeel(
        input.analysis,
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
      const colors = colorsForComposition({
        genre,
        fingerprint,
        seed: input.settings.seed,
        kind: section.kind,
        feel,
        progress,
        phraseIndex: phrase.index,
        previous: previousCue?.colors,
      });
      const cue = composePhraseCue({
        kind: section.kind,
        feel,
        seed: input.settings.seed,
        phraseIndex: phrase.index,
        sectionStart: section.startSeconds,
        progress,
        genre,
        fingerprint,
        previous: previousCue,
        colors,
      });
      if (section.kind === "drop" && motif) {
        cue.beamLook = motif.beamLook;
        cue.spatialMode = motif.spatialMode;
        cue.trajectoryKind = motif.kind;
        cue.reasons.push(
          `Drop motif ${motif.id} appearance ${motif.appearance} develops the previous drop picture.`,
        );
      }
      if (
        section.kind !== "drop" &&
        previousCue &&
        cue.beamAction === previousCue.beamAction &&
        cue.spatialMode === previousCue.spatialMode &&
        cue.beamLook === previousCue.beamLook
      ) {
        Object.assign(
          cue,
          varyRepeatedCue(
            cue,
            hashToUnit(fnv1a32(`${fingerprint}:${phraseSerial}:vary`)),
          ),
        );
      }
      const roles = assignGroupRoles({
        assignments,
        scene: cue.scene,
        vocal: feel.vocal,
        energy: feel.energy,
        dropIndex: dropCount,
        seedUnit: hashToUnit(fnv1a32(`${fingerprint}:${phraseSerial}`)),
      });
      const activeIds = (role: ShowPhraseRecord["groups"][number]["role"]) =>
        roles
          .filter(
            (entry) => entry.role === role && entry.assignment !== "inactive",
          )
          .flatMap((entry) => entry.fixtureIds);
      const fade = fadeForSection(section.kind, phrase.index === 0);
      const fadeOut =
        phrase.index === sectionPhrases.length - 1
          ? section.kind === "outro"
            ? 1.3
            : section.kind === "drop" ||
                section.kind === "build-up" ||
                section.kind === "fake-drop"
              ? 0.12
              : 0.7
          : fade;

      const liveBeams = cue.cast.beams
        ? sliceIdsByRegion(
            input.fixtures,
            activeIds("rear-beams").length > 0
              ? activeIds("rear-beams")
              : beams,
            cue.beamSlice,
          )
        : [];
      const liveSpots = cue.cast.spots
        ? sliceIdsByRegion(
            input.fixtures,
            activeIds("front-moving-heads"),
            cue.spotSlice,
          )
        : [];
      const liveWashes = cue.cast.washes
        ? sliceIdsByRegion(
            input.fixtures,
            activeIds("wash").length > 0 ? activeIds("wash") : washes,
            cue.washSlice,
          )
        : [];
      const liveLasers = cue.cast.lasers ? activeIds("lasers") : [];
      const liveBars =
        cue.cast.bars &&
        activeIds("led-bars").concat(activeIds("led-strips")).length > 0
          ? [...activeIds("led-bars"), ...activeIds("led-strips")]
          : cue.cast.bars
            ? bars
            : [];

      programMoverLayer({
        effects,
        rng,
        settings: input.settings,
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
        role: "beams",
        seed: input.settings.seed,
        phraseIndex: phraseSerial,
      });
      programMoverLayer({
        effects,
        rng,
        settings: input.settings,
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
        role: "spots",
        seed: input.settings.seed,
        phraseIndex: phraseSerial,
      });
      programMoverLayer({
        effects,
        rng,
        settings: input.settings,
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
        role: "washes",
        seed: input.settings.seed,
        phraseIndex: phraseSerial,
      });
      if (liveLasers.length > 0) {
        programMoverLayer({
          effects,
          rng,
          settings: input.settings,
          start: phrase.startSeconds,
          length,
          fade,
          fadeOut,
          cue,
          fixtureIds: liveLasers,
          groups: groupIds(assignments, ["lasers"]),
          look: cue.laserLook,
          action: cue.laserAction,
          color: cue.colors.accent,
          secondary: cue.colors.color,
          intensity: cue.laserIntensity,
          bpm,
          role: "lasers",
          seed: input.settings.seed,
          phraseIndex: phraseSerial,
        });
      }
      if (liveBars.length > 0) {
        const type =
          cue.barPattern === "wash"
            ? "wash"
            : cue.barPattern === "alternating"
              ? "alternating"
              : cue.barPattern === "chase"
                ? "chase"
                : "color-chase";
        pushEffect(
          effects,
          makeEffect(
            rng,
            type,
            phrase.startSeconds,
            length,
            liveBars,
            groupIds(assignments, ["led-bars", "led-strips"]),
            input.settings,
            {
              name: `${cue.name} bars`,
              intensity: cue.barIntensity,
              speed: cyclesPerSecond(bpm, cue.barBeats),
              color: cue.colors.color,
              secondaryColor: cue.colors.secondary,
              spread: cue.spread,
              transition: cue.transition,
              beatWidth: cue.barBeats,
              direction: 1,
            },
          ),
        );
      }

      windows.push({
        startSeconds: phrase.startSeconds,
        endSeconds: phrase.endSeconds,
        cue,
      });

      const record: ShowPhraseRecord & {
        spatialMode?: ProceduralCue["spatialMode"];
        trajectoryKind?: TrajectoryKind;
      } = {
        startSeconds: phrase.startSeconds,
        endSeconds: phrase.endSeconds,
        sectionKind: section.kind,
        phraseIndex: phraseSerial,
        motifId: motif?.id ?? "none",
        motifAppearance: motif?.appearance ?? 0,
        features: completePhraseFeel(feel),
        groups: roles.map((entry) => ({
          role: entry.role,
          assignment: entry.assignment,
        })),
        movement: `${cue.beamLook}/${cue.beamAction}/${cue.spatialMode}`,
        colors: cue.colors,
        accents: [],
        reasons: cue.reasons,
        similarityToPrevious: 0,
        spatialMode: cue.spatialMode,
        trajectoryKind: cue.trajectoryKind,
      };
      if (previousRecord) {
        record.similarityToPrevious = phraseSimilarity(record, previousRecord);
        if (record.similarityToPrevious > 0.86) {
          record.reasons.push(
            "High similarity to the previous phrase was noted for motif control.",
          );
        }
      }
      phrases.push(record);
      previousCue = cue;
      previousRecord = record;
      phraseSerial += 1;
    });

    if (
      section.kind === "build-up" &&
      (genre === "edm" || genre === "hardstyle")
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
          input.settings,
          { intensity: 1, fadeInSeconds: 0.01, fadeOutSeconds: 0.01 },
        ),
      );
    }

    if (section.kind === "drop") {
      const colors = windows.at(-1)?.cue.colors;
      pushEffect(
        effects,
        makeEffect(
          rng,
          "blinder-hit",
          section.startSeconds,
          0.28,
          blinders,
          groupIds(assignments, ["blinders"]),
          input.settings,
          {
            intensity: 1,
            fadeInSeconds: 0.01,
            fadeOutSeconds: 0.14,
            color: colors?.color,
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
          input.settings,
          {
            intensity: 1,
            color: colors?.color,
            secondaryColor: colors?.secondary,
          },
        ),
      );
    }
  }

  const accents = planAccentEffects({
    analysis: input.analysis,
    assignments,
    rng,
    settings: input.settings,
    lookEffects: effects,
    phrases,
    score,
    fingerprint,
  });
  for (const phrase of phrases) {
    phrase.accents =
      accents.accentsByPhrase.get(
        phrase.phraseIndex + Math.round(phrase.startSeconds * 1000),
      ) ?? [];
  }

  return {
    fingerprint,
    effects: [...effects, ...accents.effects].sort(
      (a, b) => a.startSeconds - b.startSeconds,
    ),
    windows,
    phrases,
  };
}
