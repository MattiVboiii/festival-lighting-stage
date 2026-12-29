import { describe, expect, it } from "vitest";
import {
  beamAirTypeScale,
  beamSolidAngleAirGain,
  combinedBeamAirGain,
} from "@/renderer/fixtures/beamAirGain";

describe("beamSolidAngleAirGain", () => {
  it("returns 1 for a 25 degree full beam (12.5 half)", () => {
    expect(beamSolidAngleAirGain(25)).toBeCloseTo(1, 2);
  });

  it("raises gain for narrow beams and lowers it for wide cones", () => {
    expect(beamSolidAngleAirGain(8)).toBeGreaterThan(beamSolidAngleAirGain(40));
  });

  it("clamps extreme values", () => {
    expect(beamSolidAngleAirGain(2)).toBeLessThanOrEqual(4);
    expect(beamSolidAngleAirGain(90)).toBeGreaterThanOrEqual(0.25);
  });
});

describe("combinedBeamAirGain", () => {
  it("zeros air for blinders and LED fixtures", () => {
    expect(beamAirTypeScale("blinder")).toBe(0);
    expect(combinedBeamAirGain("blinder", 40)).toBe(0);
    expect(combinedBeamAirGain("led-bar", 30)).toBe(0);
  });

  it("keeps wash air much lower than beam moving heads at the same angle", () => {
    const wash = combinedBeamAirGain("moving-head-wash", 40);
    const beam = combinedBeamAirGain("moving-head-beam", 40);
    expect(wash).toBeLessThan(beam * 0.2);
  });
});