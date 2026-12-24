import { describe, expect, it } from "vitest";
import { createLightingProject } from "@/core/project/createProject";
import {
  setFixtureName,
  setFixtureState,
  setFixtureTransform,
} from "@/core/project/mutations";

describe("fixture mutations", () => {
  it("updates name, transform, and pan/tilt on the same fixture object", () => {
    const project = createLightingProject("Mutation Test");
    const fixture = project.fixtures[0];
    expect(fixture).toBeDefined();
    if (!fixture) {
      return;
    }

    const renamed = setFixtureName(project, fixture.id, "Key Beam");
    const moved = setFixtureTransform(
      renamed,
      fixture.id,
      { x: 1.5, y: 8, z: -2 },
      { x: 180, y: 15, z: 0 },
    );
    const aimed = setFixtureState(moved, fixture.id, { pan: 32, tilt: 18 });
    const updated = aimed.fixtures.find((entry) => entry.id === fixture.id);

    expect(updated?.name).toBe("Key Beam");
    expect(updated?.position).toEqual({ x: 1.5, y: 8, z: -2 });
    expect(updated?.state.pan).toBe(32);
    expect(updated?.state.tilt).toBe(18);
  });
});
