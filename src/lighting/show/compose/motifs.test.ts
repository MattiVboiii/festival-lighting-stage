import { rgb } from "@/core/math";
import { developMotif, phraseSimilarity } from "@/lighting/show/compose/motifs";
import type { ShowPhraseRecord } from "@/lighting/show/types";
import { describe, expect, it } from "vitest";

function phrase(
  overrides: Partial<ShowPhraseRecord> = {},
): ShowPhraseRecord {
  return {
    startSeconds: 0,
    endSeconds: 4,
    sectionKind: "drop",
    phraseIndex: 0,
    motifId: "motif-a",
    motifAppearance: 1,
    features: {
      energy: 0.8,
      low: 0.7,
      flux: 0.4,
      vocal: 0.1,
      kickRate: 0.8,
      hatRate: 0.4,
      snareRate: 0.3,
      density: 0.75,
      energySlope: 0,
      energyVariance: 0.1,
      lowChange: 0,
      rhythmicDensity: 0.7,
      transientDensity: 0.4,
      peak: 0.85,
      novelty: 0.2,
      shape: "steady",
    },
    groups: [
      { role: "rear-beams", assignment: "primary-movement" },
      { role: "wash", assignment: "atmosphere" },
    ],
    movement: "fan/alternating/symmetry",
    colors: {
      color: rgb(0.2, 0.6, 1),
      secondary: rgb(1, 0.3, 0.4),
      wash: rgb(0.2, 0.5, 0.9),
      accent: rgb(1, 1, 1),
    },
    accents: [],
    reasons: [],
    similarityToPrevious: 0,
    ...overrides,
  };
}

describe("motif development", () => {
  it("scores identical phrase compositions as highly similar", () => {
    expect(phraseSimilarity(phrase(), phrase())).toBeGreaterThan(0.9);
  });

  it("develops a later drop motif without cloning the first appearance", () => {
    const first = developMotif(null, 0, 0.2);
    const second = developMotif(first, 1, 0.2);
    expect(second.id).toBe(first.id);
    expect(second.appearance).toBe(2);
    expect(`${second.kind}:${second.spatialMode}:${second.beamLook}`).not.toBe(
      `${first.kind}:${first.spatialMode}:${first.beamLook}`,
    );
  });
});
