import { describe, expect, it } from "vitest";
import { createLightingProject } from "@/core/project/createProject";
import { setFixtureGroup, setGroupVisibility } from "@/core/project/mutations";
import { fixtureIdsInGroup, isFixtureVisible } from "@/lighting/groups";

describe("fixture groups", () => {
  it("selects every fixture that belongs to a group", () => {
    const project = createLightingProject("Group Test");
    const beamGroup = project.groups.find((group) => group.name === "Rear Beams");
    expect(beamGroup).toBeDefined();
    if (!beamGroup) {
      return;
    }

    const ids = fixtureIdsInGroup(project.fixtures, beamGroup.id);
    expect(ids).toHaveLength(12);
  });

  it("reassigns fixtures and hides them when the group is invisible", () => {
    const project = createLightingProject("Visibility Test");
    const washGroup = project.groups.find((group) => group.name === "Wash Fixtures");
    const firstFixture = project.fixtures[0];
    expect(washGroup).toBeDefined();
    expect(firstFixture).toBeDefined();
    if (!washGroup || !firstFixture) {
      return;
    }

    const reassigned = setFixtureGroup(project, [firstFixture.id], washGroup.id);
    const hidden = setGroupVisibility(reassigned, washGroup.id, false);
    const moved = hidden.fixtures.find((fixture) => fixture.id === firstFixture.id);

    expect(moved?.groupId).toBe(washGroup.id);
    expect(moved ? isFixtureVisible(moved, hidden.groups) : true).toBe(false);
  });
});
