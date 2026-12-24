import {
  followFixtureMotion,
  PAN_SPEED_DEG,
  TILT_SPEED_DEG,
} from "@/lighting/show/motion";
import type { FixtureState } from "@/lighting/types";
import { describe, expect, it } from "vitest";

const TARGET: FixtureState = {
  pan: 80,
  tilt: 50,
  dimmer: 1,
  color: { r: 1, g: 1, b: 1 },
  zoom: 0.4,
  focus: 0.5,
  strobe: 0,
  gobo: 0,
};

describe("moving head motion", () => {
  it("slews pan and tilt toward a new aim instead of snapping", () => {
    const start = {
      pan: 0,
      tilt: 18,
      panVelocity: 0,
      tiltVelocity: 0,
    };
    const next = followFixtureMotion(start, TARGET, 1 / 60, false);

    expect(next.pan).toBeGreaterThan(0);
    expect(next.pan).toBeLessThan(PAN_SPEED_DEG / 60 + 0.001);
    expect(next.tilt).toBeGreaterThan(18);
    expect(next.tilt).toBeLessThan(18 + TILT_SPEED_DEG / 60 + 0.001);
    expect(next.pan).toBeLessThan(TARGET.pan);
    expect(next.tilt).toBeLessThan(TARGET.tilt);
  });

  it("snaps to the evaluated aim after a seek", () => {
    const next = followFixtureMotion(
      { pan: 0, tilt: 18, panVelocity: 0, tiltVelocity: 0 },
      TARGET,
      1 / 60,
      true,
    );
    expect(next.pan).toBe(TARGET.pan);
    expect(next.tilt).toBe(TARGET.tilt);
  });
});
