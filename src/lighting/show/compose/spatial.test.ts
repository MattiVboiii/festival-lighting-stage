import { createLightingProject } from "@/core/project/createProject";
import { assignShowFixtureGroups } from "@/lighting/show/assignGroups";
import {
  assignGroupRoles,
  chooseSpatialMode,
  classifyStageRegions,
  sliceIdsByRegion,
} from "@/lighting/show/compose/spatial";
import { describe, expect, it } from "vitest";

describe("spatial composition", () => {
  it("classifies fixtures by actual stage position", () => {
    const project = createLightingProject("Spatial Regions");
    const beams = project.fixtures.filter(
      (fixture) => fixture.type === "moving-head-beam",
    );
    const regions = classifyStageRegions(
      project.fixtures,
      beams.map((fixture) => fixture.id),
    );
    expect(regions.left.length + regions.right.length + regions.center.length).toBe(
      beams.length,
    );
    expect(regions.left.every((id) => {
      const fixture = beams.find((entry) => entry.id === id);
      return (fixture?.position.x ?? 0) < -0.6;
    })).toBe(true);
  });

  it("slices left and right from fixture coordinates rather than array order", () => {
    const project = createLightingProject("Spatial Slice");
    const beams = project.fixtures.filter(
      (fixture) => fixture.type === "moving-head-beam",
    );
    const ids = [...beams].reverse().map((fixture) => fixture.id);
    const left = sliceIdsByRegion(project.fixtures, ids, "left");
    const right = sliceIdsByRegion(project.fixtures, ids, "right");
    expect(left.length).toBeGreaterThan(0);
    expect(right.length).toBeGreaterThan(0);
    expect(left.every((id) => (project.fixtures.find((fixture) => fixture.id === id)?.position.x ?? 1) <= 0)).toBe(true);
    expect(right.every((id) => (project.fixtures.find((fixture) => fixture.id === id)?.position.x ?? -1) > 0)).toBe(true);
  });

  it("changes group roles between sparse and drop scenes", () => {
    const project = createLightingProject("Group Roles");
    const assignments = assignShowFixtureGroups(project.fixtures, project.groups);
    const sparse = assignGroupRoles({
      assignments,
      scene: "sparse",
      vocal: 0.05,
      energy: 0.2,
      dropIndex: 0,
      seedUnit: 0.2,
    });
    const drop = assignGroupRoles({
      assignments,
      scene: "drop",
      vocal: 0.05,
      energy: 0.9,
      dropIndex: 1,
      seedUnit: 0.8,
    });
    const sparseLasers = sparse.find((entry) => entry.role === "lasers");
    const dropLasers = drop.find((entry) => entry.role === "lasers");
    expect(sparseLasers?.assignment).toBe("inactive");
    expect(dropLasers?.assignment).not.toBe("inactive");
    expect(chooseSpatialMode({ seedUnit: 0.1, scene: "drop", previous: "symmetry" })).not.toBe(
      "symmetry",
    );
  });
});
