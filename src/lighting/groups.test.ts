import { createLightingProject } from "@/core/project/createProject";
import { setFixtureGroup, setGroupVisibility } from "@/core/project/mutations";
import {
  fixtureIdsInGroup,
  groupNameForFixture,
  isFixtureVisible,
} from "@/lighting/groups";
import { FIXTURE_INVENTORY } from "@/lighting/inventory";
import { TEMPLATE_3_ID } from "@/stage/templates";
import { describe, expect, it } from "vitest";

describe("fixture groups", () => {
  it("selects every fixture that belongs to a group", () => {
    const project = createLightingProject("Group Test");
    const beamGroup = project.groups.find(
      (group) => group.name === "Stage Beams",
    );
    expect(beamGroup).toBeDefined();
    if (!beamGroup) {
      return;
    }

    const ids = fixtureIdsInGroup(project.fixtures, beamGroup.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(
      ids.every((id) =>
        project.fixtures.some(
          (fixture) => fixture.id === id && fixture.type === "moving-head-beam",
        ),
      ),
    ).toBe(true);
    expect(
      project.fixtures.filter((fixture) => fixture.type === "moving-head-beam"),
    ).toHaveLength(
      FIXTURE_INVENTORY.find((entry) => entry.type === "moving-head-beam")
        ?.quantity ?? 0,
    );
  });

  it("reassigns fixtures and hides them when the group is invisible", () => {
    const project = createLightingProject("Visibility Test");
    const washGroup = project.groups.find(
      (group) => group.name === "Stage Washes",
    );
    const firstFixture = project.fixtures[0];
    expect(washGroup).toBeDefined();
    expect(firstFixture).toBeDefined();
    if (!washGroup || !firstFixture) {
      return;
    }

    const reassigned = setFixtureGroup(
      project,
      [firstFixture.id],
      washGroup.id,
    );
    const hidden = setGroupVisibility(reassigned, washGroup.id, false);
    const moved = hidden.fixtures.find(
      (fixture) => fixture.id === firstFixture.id,
    );

    expect(moved?.groupId).toBe(washGroup.id);
    expect(moved ? isFixtureVisible(moved, hidden.groups) : true).toBe(false);
  });

  it("keeps hall, stage, and side fixtures in matching spatial groups", () => {
    expect(groupNameForFixture("moving-head-wash", "Wash Center 1")).toBe(
      "Hall Washes",
    );
    expect(groupNameForFixture("moving-head-wash", "Wash Stage L1")).toBe(
      "Stage Washes",
    );
    expect(groupNameForFixture("moving-head-wash", "Wash Wall L1")).toBe(
      "Side Washes",
    );
    expect(groupNameForFixture("led-bar", "Bar Center 1")).toBe(
      "Hall LED Bars",
    );
    expect(groupNameForFixture("led-bar", "Bar Stage 1")).toBe(
      "Stage LED Bars",
    );
    expect(groupNameForFixture("led-bar", "Bar Wall L1")).toBe("Side LED Bars");

    const project = createLightingProject("Dock Groups", TEMPLATE_3_ID);
    const hallWashes = project.groups.find(
      (group) => group.name === "Hall Washes",
    );
    const hallBars = project.groups.find(
      (group) => group.name === "Hall LED Bars",
    );
    expect(hallWashes).toBeDefined();
    expect(hallBars).toBeDefined();
    if (!hallWashes || !hallBars) {
      return;
    }

    const hallWashNames = project.fixtures
      .filter((fixture) => fixture.groupId === hallWashes.id)
      .map((fixture) => fixture.name);
    const hallBarNames = project.fixtures
      .filter((fixture) => fixture.groupId === hallBars.id)
      .map((fixture) => fixture.name);

    expect(hallWashNames.some((name) => name.startsWith("Wash Center"))).toBe(
      true,
    );
    expect(hallBarNames.some((name) => name.startsWith("Bar Portal"))).toBe(
      true,
    );
    expect(hallBarNames.some((name) => name.startsWith("Bar Wall"))).toBe(
      false,
    );
  });
});
