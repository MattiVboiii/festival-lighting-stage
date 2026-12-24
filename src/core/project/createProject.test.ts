import { describe, expect, it } from "vitest";
import { createLightingProject } from "@/core/project/createProject";
import { PROJECT_SCHEMA_VERSION } from "@/core/project/types";
import { TOTAL_FIXTURE_COUNT } from "@/lighting/inventory";
import { INITIAL_GROUP_NAMES } from "@/lighting/groups";

describe("createLightingProject", () => {
  it("creates a versioned EDM project with the required fixture inventory", () => {
    const project = createLightingProject("Warehouse Test");

    expect(project.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
    expect(project.name).toBe("Warehouse Test");
    expect(project.stage.templateId).toBe("edm-mainstage");
    expect(project.fixtures).toHaveLength(TOTAL_FIXTURE_COUNT);
    expect(project.groups.map((group) => group.name)).toEqual([...INITIAL_GROUP_NAMES]);
    expect(new Set(project.fixtures.map((fixture) => fixture.id)).size).toBe(
      TOTAL_FIXTURE_COUNT,
    );
  });

  it("assigns every fixture a profile, transform, and group", () => {
    const project = createLightingProject("Assignment Test");
    const groupIds = new Set(project.groups.map((group) => group.id));

    for (const fixture of project.fixtures) {
      expect(fixture.profileId.length).toBeGreaterThan(0);
      expect(fixture.groupId).not.toBeNull();
      expect(groupIds.has(fixture.groupId ?? "")).toBe(true);
      expect(fixture.state.dimmer).toBeGreaterThan(0);
    }
  });
});
