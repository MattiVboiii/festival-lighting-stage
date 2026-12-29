import { clamp01 } from "@/core/math";
import { evaluateShowAtTime } from "@/lighting/show/evaluate";
import { phraseSimilarity } from "@/lighting/show/compose/motifs";
import type { GeneratedLightingShow } from "@/lighting/show/types";
import type { Fixture } from "@/lighting/types";

export interface ShowQualityReport {
  phraseDiversity: number;
  motionDiversity: number;
  spatialDiversity: number;
  musicalAlignment: number;
  dynamicContrast: number;
  groupUtilization: number;
  repetition: number;
  strobeDensity: number;
  transitionSmoothness: number;
  effectDensity: number;
  overall: number;
}

function uniqueRatio(values: string[]): number {
  if (values.length === 0) {
    return 0;
  }
  return new Set(values).size / values.length;
}

export function evaluateShowQuality(
  show: GeneratedLightingShow,
  fixtures: readonly Fixture[],
): ShowQualityReport {
  const phrases = show.phrases ?? [];
  const phraseDiversity =
    phrases.length <= 1
      ? 0.5
      : clamp01(
          1 -
            phrases
              .slice(1)
              .reduce((sum, phrase) => sum + phrase.similarityToPrevious, 0) /
              Math.max(1, phrases.length - 1),
        );
  const motionDiversity = uniqueRatio(phrases.map((phrase) => phrase.movement));
  const spatialDiversity = uniqueRatio(
    phrases.map((phrase) =>
      phrase.groups
        .filter((group) => group.assignment !== "inactive")
        .map((group) => `${group.role}:${group.assignment}`)
        .join("|"),
    ),
  );
  const accentTimes = phrases.flatMap((phrase) =>
    phrase.accents.map((accent) => accent.timeSeconds),
  );
  const eventTimes = [...(show.kickTimes ?? []), ...(show.snareTimes ?? [])];
  const aligned = accentTimes.filter((time) =>
    eventTimes.some((event) => Math.abs(event - time) < 0.09),
  ).length;
  const musicalAlignment =
    accentTimes.length === 0 ? 0.55 : clamp01(aligned / accentTimes.length);
  const feels = show.sectionFeels ?? [];
  const intro = feels.find((feel) => feel.kind === "intro");
  const drop = feels.find((feel) => feel.kind === "drop");
  let dynamicContrast = 0.5;
  if (intro && drop) {
    const introDimmer = averageDimmer(
      show,
      fixtures,
      (intro.startSeconds + intro.endSeconds) / 2,
    );
    const dropDimmer = averageDimmer(
      show,
      fixtures,
      drop.startSeconds + (drop.endSeconds - drop.startSeconds) * 0.4,
    );
    dynamicContrast = clamp01((dropDimmer - introDimmer + 0.15) / 0.7);
  }
  const activeGroups = phrases.flatMap((phrase) =>
    phrase.groups.filter((group) => group.assignment !== "inactive"),
  ).length;
  const totalGroups = Math.max(1, phrases.length * Math.max(1, show.fixtureGroups.length));
  const utilization = activeGroups / totalGroups;
  const groupUtilization = clamp01(1 - Math.abs(utilization - 0.62) * 1.4);
  const repetition = clamp01(
    phrases.filter((phrase) => phrase.similarityToPrevious > 0.9).length /
      Math.max(1, phrases.length),
  );
  const strobes = show.effects.filter((effect) => effect.type === "strobe-burst");
  const strobeDensity = clamp01(strobes.length / Math.max(8, show.durationSeconds * 0.7));
  const transitionSmoothness = clamp01(
    1 -
      phrases.filter(
        (phrase, index) =>
          index > 0 && phrase.similarityToPrevious < 0.12,
      ).length /
        Math.max(1, phrases.length),
  );
  const effectDensity = clamp01(
    show.effects.length / Math.max(20, show.durationSeconds * 6),
  );
  const overall = clamp01(
    phraseDiversity * 0.16 +
      motionDiversity * 0.12 +
      spatialDiversity * 0.12 +
      musicalAlignment * 0.12 +
      dynamicContrast * 0.12 +
      groupUtilization * 0.1 +
      (1 - repetition) * 0.08 +
      (1 - strobeDensity) * 0.08 +
      transitionSmoothness * 0.05 +
      (1 - Math.abs(effectDensity - 0.45)) * 0.05,
  );
  return {
    phraseDiversity,
    motionDiversity,
    spatialDiversity,
    musicalAlignment,
    dynamicContrast,
    groupUtilization,
    repetition,
    strobeDensity,
    transitionSmoothness,
    effectDensity,
    overall,
  };
}

function averageDimmer(
  show: GeneratedLightingShow,
  fixtures: readonly Fixture[],
  timeSeconds: number,
): number {
  const states = evaluateShowAtTime(show, fixtures, timeSeconds);
  if (fixtures.length === 0) {
    return 0;
  }
  return (
    fixtures.reduce((sum, fixture) => sum + (states[fixture.id]?.dimmer ?? 0), 0) /
    fixtures.length
  );
}

export function comparePhraseRecords(
  left: NonNullable<GeneratedLightingShow["phrases"]>[number],
  right: NonNullable<GeneratedLightingShow["phrases"]>[number],
): number {
  return phraseSimilarity(left, right);
}
