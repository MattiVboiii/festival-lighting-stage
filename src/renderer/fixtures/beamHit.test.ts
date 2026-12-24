import { findBeamHit } from "@/renderer/fixtures/beamHit";
import type { StageObject } from "@/stage/types";
import * as THREE from "three";
import { describe, expect, it } from "vitest";

const floor: StageObject = {
  id: "floor-test",
  name: "Test Floor",
  kind: "floor",
  position: { x: 0, y: 0.04, z: 0 },
  rotation: { x: 0, y: 0, z: 0 },
  scale: { x: 1, y: 1, z: 1 },
  size: { x: 20, y: 0.08, z: 20 },
  visible: true,
};

const wall: StageObject = {
  id: "wall-test",
  name: "Test Wall",
  kind: "wall",
  position: { x: 6, y: 4, z: 0 },
  rotation: { x: 0, y: 0, z: 0 },
  scale: { x: 1, y: 1, z: 1 },
  size: { x: 0.4, y: 8, z: 12 },
  visible: true,
};

describe("findBeamHit", () => {
  it("hits the floor below a downward beam", () => {
    const hit = findBeamHit(
      new THREE.Vector3(0, 5, 0),
      new THREE.Vector3(0, -1, 0),
      12,
      [floor],
      null,
      {
        point: new THREE.Vector3(),
        normal: new THREE.Vector3(),
        distance: 0,
      },
    );

    expect(hit).not.toBeNull();
    expect(hit?.distance).toBeCloseTo(4.92, 2);
    expect(hit?.point.y).toBeCloseTo(0.08, 2);
    expect(hit?.normal.y).toBeGreaterThan(0.9);
  });

  it("ignores very near hits so a beam can leave its mounting hardware", () => {
    const hit = findBeamHit(
      new THREE.Vector3(0, 0.2, 0),
      new THREE.Vector3(0, -1, 0),
      4,
      [floor],
      null,
      {
        point: new THREE.Vector3(),
        normal: new THREE.Vector3(),
        distance: 0,
      },
    );

    expect(hit).toBeNull();
  });

  it("hits a side wall before the beam reaches its full length", () => {
    const hit = findBeamHit(
      new THREE.Vector3(0, 4, 0),
      new THREE.Vector3(1, 0, 0),
      12,
      [floor, wall],
      null,
      {
        point: new THREE.Vector3(),
        normal: new THREE.Vector3(),
        distance: 0,
      },
    );

    expect(hit).not.toBeNull();
    expect(hit?.point.x).toBeCloseTo(5.8, 2);
    expect(hit?.normal.x).toBeLessThan(-0.9);
  });
});
