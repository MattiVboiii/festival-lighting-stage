import { createLightingProject } from "@/core/project/createProject";
import { PROJECT_SCHEMA_VERSION } from "@/core/project/types";
import { INITIAL_GROUP_NAMES } from "@/lighting/groups";
import { TOTAL_FIXTURE_COUNT } from "@/lighting/inventory";
import { ROTTERDAM_FIXTURE_COUNT } from "@/lighting/rotterdamPlacements";
import { WAREHOUSE_FIXTURE_COUNT } from "@/lighting/warehousePlacements";
import { TEMPLATE_1_ID, TEMPLATE_2_ID, TEMPLATE_3_ID } from "@/stage/templates";
import { describe, expect, it } from "vitest";

describe("createLightingProject", () => {
  it("creates a versioned Template 1 project with the required fixture inventory", () => {
    const project = createLightingProject("Warehouse Test");

    expect(project.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
    expect(project.name).toBe("Warehouse Test");
    expect(project.stage.templateId).toBe(TEMPLATE_1_ID);
    expect(project.fixtures).toHaveLength(TOTAL_FIXTURE_COUNT);
    expect(project.groups.map((group) => group.name)).toEqual([
      ...INITIAL_GROUP_NAMES,
    ]);
    expect(new Set(project.fixtures.map((fixture) => fixture.id)).size).toBe(
      TOTAL_FIXTURE_COUNT,
    );
  });

  it("creates a warehouse rave project from Template 2", () => {
    const project = createLightingProject("Hall Test", TEMPLATE_2_ID);

    expect(project.stage.templateId).toBe(TEMPLATE_2_ID);
    expect(project.stage.name).toBe("Underground Warehouse Rave");
    expect(project.fixtures).toHaveLength(WAREHOUSE_FIXTURE_COUNT);
    expect(
      project.stage.objects.some((object) => object.kind === "pillar"),
    ).toBe(true);
    expect(project.groups.map((group) => group.name)).toEqual([
      ...INITIAL_GROUP_NAMES,
    ]);
  });

  it("creates a Rotterdam dock hall project from Template 3", () => {
    const project = createLightingProject("Dock Test", TEMPLATE_3_ID);

    expect(project.stage.templateId).toBe(TEMPLATE_3_ID);
    expect(project.stage.name).toBe("Rotterdam Dock Hall");
    expect(project.fixtures).toHaveLength(ROTTERDAM_FIXTURE_COUNT);
    expect(
      project.stage.objects.some((object) => object.name === "Main Stage Deck"),
    ).toBe(true);
    expect(
      project.stage.objects.some((object) =>
        object.name.includes("Hang Array"),
      ),
    ).toBe(true);
    expect(
      project.fixtures.some((fixture) => fixture.type === "led-strip"),
    ).toBe(true);
    expect(project.groups.map((group) => group.name)).toEqual([
      ...INITIAL_GROUP_NAMES,
    ]);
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
