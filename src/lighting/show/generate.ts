import type { AudioAnalysis, SongSection } from "@/audio/types";
import { createId, nowIso } from "@/core/ids";
import type { LightingCue } from "@/core/project/types";
import { assignShowFixtureGroups } from "@/lighting/show/assignGroups";
import {
  beatTimesFromAnalysis,
  sectionFeelForKind,
} from "@/lighting/show/beatSync";
import { composeLightingShow } from "@/lighting/show/compose/show";
import {
  SHOW_SCHEMA_VERSION,
  type GeneratedLightingShow,
  type ShowGenerationSettings,
  type ShowSectionFeel,
} from "@/lighting/show/types";
import type { Fixture, FixtureGroup } from "@/lighting/types";

export function generateLightingShow(input: {
  analysis: AudioAnalysis;
  fixtures: readonly Fixture[];
  groups: readonly FixtureGroup[];
  settings: ShowGenerationSettings;
}): GeneratedLightingShow {
  const fixtureGroups = assignShowFixtureGroups(input.fixtures, input.groups);
  const beatTimes = beatTimesFromAnalysis(input.analysis);
  const composed = composeLightingShow(input);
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
    effects: composed.effects,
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
    songFingerprint: composed.fingerprint,
    phrases: composed.phrases,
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
