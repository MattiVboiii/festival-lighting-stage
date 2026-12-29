import { aimMovingHeadAt } from "@/lighting/aim";
import { describe, expect, it } from "vitest";

describe("moving-head booth aim", () => {
  it("points a hung fixture toward a target behind and below it", () => {
    const aim = aimMovingHeadAt(
      {
        position: { x: -4, y: 11.4, z: -6.2 },
        rotation: { x: 0, y: 0, z: 0 },
      },
      { x: 0, y: 3.05, z: 1.7 },
    );

    expect(aim.pan).toBeGreaterThan(8);
    expect(aim.tilt).toBeGreaterThan(20);
    expect(aim.tilt).toBeLessThan(70);
  });

  it("keeps pan near zero when the target is straight ahead", () => {
    const aim = aimMovingHeadAt(
      {
        position: { x: 0, y: 10, z: 14 },
        rotation: { x: 0, y: 0, z: 0 },
      },
      { x: 0, y: 2.4, z: 18.4 },
    );

    expect(aim.pan).toBeCloseTo(0, 5);
    expect(aim.tilt).toBeGreaterThan(40);
  });
});
