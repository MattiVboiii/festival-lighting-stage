import {
  beatPhaserLevel,
  spreadPhase,
  transitionWaveform,
} from "@/lighting/show/phaser";
import { describe, expect, it } from "vitest";

describe("phaser spread and transitions", () => {
  it("mirrors wings from stage center", () => {
    const phases = [0, 1, 2, 3, 4].map((index) =>
      spreadPhase("wings2", index, 5),
    );
    expect(phases[0]).toBeCloseTo(phases[4]!, 5);
    expect(phases[1]).toBeCloseTo(phases[3]!, 5);
    expect(phases[2]).toBeLessThan(phases[0]!);
  });

  it("snaps and sine transitions differ at midpoint", () => {
    expect(transitionWaveform("snap", 0.25)).toBe(0);
    expect(transitionWaveform("snap", 0.75)).toBe(1);
    expect(transitionWaveform("sine", 0.25)).toBeGreaterThan(0.2);
  });

  it("offsets beat phaser by spread", () => {
    const base = beatPhaserLevel({
      beatIndex: 4,
      timeSinceBeat: 0.1,
      beatPeriodSeconds: 0.5,
      widthBeats: 2,
      spreadOffset: 0,
      transition: "sine",
    });
    const shifted = beatPhaserLevel({
      beatIndex: 4,
      timeSinceBeat: 0.1,
      beatPeriodSeconds: 0.5,
      widthBeats: 2,
      spreadOffset: 0.5,
      transition: "sine",
    });
    expect(base).not.toBeCloseTo(shifted, 2);
  });
});