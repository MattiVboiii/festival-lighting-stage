import { rgb } from "@/core/math";
import { cueForBuildup, cueForPhrase } from "@/lighting/show/choreography";
import type { PhraseFeel } from "@/lighting/show/phraseFeel";
import { describe, expect, it } from "vitest";

const PALETTE = [
  rgb(0.2, 0.6, 1),
  rgb(0.95, 0.9, 0.8),
  rgb(1, 0.3, 0.45),
  rgb(0.4, 0.9, 0.7),
];

function feel(overrides: Partial<PhraseFeel> = {}): PhraseFeel {
  return {
    energy: 0.3,
    low: 0.25,
    flux: 0.2,
    vocal: 0.1,
    kickRate: 0.2,
    hatRate: 0.15,
    snareRate: 0.1,
    density: 0.28,
    ...overrides,
  };
}

describe("phrase choreography", () => {
  it("gives a drop more movement than a quiet intro phrase", () => {
    const intro = cueForPhrase({
      kind: "intro",
      feel: feel(),
      palette: PALETTE,
      seed: 7,
      phraseIndex: 0,
      sectionStart: 0,
      progress: 0.2,
    });
    const drop = cueForPhrase({
      kind: "drop",
      feel: feel({ energy: 0.9, low: 0.85, kickRate: 0.9, density: 0.88 }),
      palette: PALETTE,
      seed: 7,
      phraseIndex: 0,
      sectionStart: 24,
      progress: 0.4,
    });

    expect(drop.amplitude).toBeGreaterThan(intro.amplitude);
    expect(drop.intensity).toBeGreaterThan(intro.intensity);
    expect(intro.amplitude).toBeGreaterThan(0.1);
    expect(drop.amplitude).toBeLessThan(0.6);
  });

  it("changes look, move, and color when the phrase feel changes", () => {
    const vocal = cueForPhrase({
      kind: "verse",
      feel: feel({ vocal: 0.8, energy: 0.4 }),
      palette: PALETTE,
      seed: 11,
      phraseIndex: 1,
      sectionStart: 8,
      progress: 0.3,
    });
    const groove = cueForPhrase({
      kind: "groove",
      feel: feel({
        vocal: 0.05,
        energy: 0.75,
        low: 0.7,
        kickRate: 0.85,
        density: 0.74,
      }),
      palette: PALETTE,
      seed: 11,
      phraseIndex: 2,
      sectionStart: 8,
      progress: 0.6,
    });

    expect(
      `${vocal.beamLook}:${vocal.beamAction}:${vocal.colors.color.r}`,
    ).not.toBe(
      `${groove.beamLook}:${groove.beamAction}:${groove.colors.color.r}`,
    );
    expect(
      vocal.spotLook === "audience" ||
        vocal.spotLook === "center" ||
        vocal.spotLook === "floor",
    ).toBe(true);
    expect(vocal.cast.spots).toBe(true);
    expect(vocal.cast.lasers).toBe(false);
    expect(groove.cast.beams).toBe(true);
  });

  it("keeps front spots on during a breakdown", () => {
    const breakdown = cueForPhrase({
      kind: "break",
      feel: feel({ energy: 0.28, vocal: 0.08, low: 0.12 }),
      palette: PALETTE,
      seed: 5,
      phraseIndex: 0,
      sectionStart: 16,
      progress: 0.4,
    });
    expect(breakdown.cast.spots).toBe(true);
    expect(breakdown.cast.lasers).toBe(false);
  });

  it("keeps quiet scenes sparse and opens the rig on the drop", () => {
    const intro = cueForPhrase({
      kind: "intro",
      feel: feel(),
      palette: PALETTE,
      seed: 7,
      phraseIndex: 0,
      sectionStart: 0,
      progress: 0.2,
    });
    const drop = cueForPhrase({
      kind: "drop",
      feel: feel({ energy: 0.9, low: 0.85, kickRate: 0.9, density: 0.88 }),
      palette: PALETTE,
      seed: 7,
      phraseIndex: 0,
      sectionStart: 24,
      progress: 0.4,
    });
    const movingGroups = (cue: typeof intro) =>
      [
        cue.cast.beams && cue.beamAction !== "hold",
        cue.cast.spots && cue.spotAction !== "hold",
        cue.cast.washes && cue.washAction !== "hold",
        cue.cast.lasers && cue.laserAction !== "hold",
      ].filter(Boolean).length;

    expect(intro.cast.lasers).toBe(false);
    expect(intro.cast.spots).toBe(false);
    expect(intro.beamSlice === "all").toBe(false);
    expect(movingGroups(intro)).toBe(1);
    expect(drop.cast.beams && drop.cast.spots && drop.cast.lasers).toBe(true);
    expect(drop.beamAction).not.toBe("hold");
    expect(drop.washAction).toBe("hold");
    expect(drop.name).not.toBe(intro.name);
  });

  it("avoids repeating the previous beam move", () => {
    const first = cueForPhrase({
      kind: "groove",
      feel: feel({ energy: 0.9, density: 0.9 }),
      palette: PALETTE,
      seed: 3,
      phraseIndex: 0,
      sectionStart: 16,
      progress: 0.1,
    });
    const second = cueForPhrase({
      kind: "groove",
      feel: feel({ energy: 0.9, density: 0.9 }),
      palette: PALETTE,
      seed: 3,
      phraseIndex: 1,
      sectionStart: 16,
      progress: 0.3,
      previousBeamMove: first.beamAction,
    });

    expect(second.beamAction).not.toBe(first.beamAction);
  });

  it("holds drop spots and washes while beams toggle or chase", () => {
    const drop = cueForPhrase({
      kind: "drop",
      feel: feel({ energy: 0.9, low: 0.85, kickRate: 0.9, density: 0.88 }),
      palette: PALETTE,
      seed: 7,
      phraseIndex: 0,
      sectionStart: 24,
      progress: 0.4,
    });
    expect(["alternating", "chase"]).toContain(drop.beamAction);
    expect(drop.spotAction).toBe("hold");
    expect(drop.washAction).toBe("hold");
    expect(drop.laserAction).toBe("hold");
    expect(drop.strobeHz).toBeGreaterThan(0);
  });

  it("picks different coordinated looks for different song keys", () => {
    const shared = {
      kind: "groove" as const,
      feel: feel({ energy: 0.7, kickRate: 0.8, density: 0.7 }),
      palette: PALETTE,
      seed: 11,
      phraseIndex: 0,
      sectionStart: 8,
      progress: 0.4,
    };
    const first = cueForPhrase({ ...shared, songKey: 128 });
    const second = cueForPhrase({ ...shared, songKey: 211 });
    expect(`${first.name}:${first.beamLook}:${first.spread}`).not.toBe(
      `${second.name}:${second.beamLook}:${second.spread}`,
    );
  });

  it("runs a dedicated build-up sequence that opens sparse and peaks into the drop", () => {
    const early = cueForBuildup({
      feel: feel({ energy: 0.42, hatRate: 0.2 }),
      palette: PALETTE,
      seed: 9,
      phraseIndex: 0,
      sectionStart: 16,
      progress: 0.08,
    });
    const late = cueForBuildup({
      feel: feel({ energy: 0.78, hatRate: 0.55, kickRate: 0.8 }),
      palette: PALETTE,
      seed: 9,
      phraseIndex: 3,
      sectionStart: 16,
      progress: 0.92,
      previousBeamMove: early.beamAction,
    });
    const groove = cueForPhrase({
      kind: "groove",
      feel: feel({ energy: 0.7, kickRate: 0.8, density: 0.7 }),
      palette: PALETTE,
      seed: 9,
      phraseIndex: 1,
      sectionStart: 8,
      progress: 0.4,
    });

    expect(early.scene).toBe("build");
    expect(late.scene).toBe("build");
    expect(early.cast.spots).toBe(false);
    expect(late.cast.spots).toBe(true);
    expect(
      cueForBuildup({
        feel: feel({ energy: 0.42, vocal: 0.7 }),
        palette: PALETTE,
        seed: 9,
        phraseIndex: 0,
        sectionStart: 16,
        progress: 0.08,
      }).cast.spots,
    ).toBe(true);
    expect(early.cast.lasers).toBe(false);
    expect(late.cast.lasers).toBe(false);
    expect(early.beamLook).toBe("aerial");
    expect(late.beamLook).not.toBe(early.beamLook);
    expect(late.intensity).toBeGreaterThan(early.intensity);
    expect(late.moveBeats).toBeLessThan(early.moveBeats);
    expect(late.barBeats).toBeLessThan(early.barBeats);
    expect(late.amplitude).toBeGreaterThan(early.amplitude);
    expect(
      `${early.beamLook}:${early.spotLook}:${early.barPattern}:${early.moveBeats}`,
    ).not.toBe(
      `${groove.beamLook}:${groove.spotLook}:${groove.barPattern}:${groove.moveBeats}`,
    );
  });
});
