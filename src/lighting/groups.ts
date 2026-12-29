import { createId } from "@/core/ids";
import type { Fixture, FixtureGroup, FixtureType } from "@/lighting/types";

export const INITIAL_GROUP_NAMES = [
  "Front Moving Heads",
  "Stage Beams",
  "Hall Beams",
  "Delay Beams",
  "Stage Washes",
  "Hall Washes",
  "Side Washes",
  "Stage LED Bars",
  "Hall LED Bars",
  "Side LED Bars",
  "LED Strips",
  "Lasers",
  "Blinders",
  "Strobes",
] as const;

export type InitialGroupName = (typeof INITIAL_GROUP_NAMES)[number];

const GROUP_COLORS: Record<InitialGroupName, string> = {
  "Front Moving Heads": "#e0b15a",
  "Stage Beams": "#5eb0ff",
  "Hall Beams": "#38bdf8",
  "Delay Beams": "#818cf8",
  "Stage Washes": "#e36ad4",
  "Hall Washes": "#d946ef",
  "Side Washes": "#f0abfc",
  "Stage LED Bars": "#3ecfcf",
  "Hall LED Bars": "#22d3ee",
  "Side LED Bars": "#67e8f9",
  "LED Strips": "#7dd3fc",
  Lasers: "#4ade80",
  Blinders: "#f0c36a",
  Strobes: "#f4f4f5",
};

export function groupNameForFixture(
  type: FixtureType,
  name = "",
): InitialGroupName {
  switch (type) {
    case "moving-head-spot":
      return "Front Moving Heads";
    case "moving-head-beam":
      if (/Delay|Hall Rear|Beam B/.test(name)) {
        return "Delay Beams";
      }
      if (/Mid|Front|Hall|Center|Roof|Side|Long|Spine|Beam D/.test(name)) {
        return "Hall Beams";
      }
      return "Stage Beams";
    case "moving-head-wash":
      if (/Stage/.test(name)) {
        return "Stage Washes";
      }
      if (/Wall|Crowd|Rail|Pillar|^Wash [LR]\d/.test(name)) {
        return "Side Washes";
      }
      if (/Center|Hang|Mid|Roof|Long/.test(name)) {
        return "Hall Washes";
      }
      return "Stage Washes";
    case "led-bar":
      if (/Stage|^Bar F\d|Circle/.test(name)) {
        return "Stage LED Bars";
      }
      if (/Wall|Pillar| T\d/.test(name)) {
        return "Side LED Bars";
      }
      return "Hall LED Bars";
    case "led-strip":
      return "LED Strips";
    case "laser":
      return "Lasers";
    case "blinder":
      return "Blinders";
    case "strobe":
      return "Strobes";
  }
}

export function createInitialGroups(): FixtureGroup[] {
  return INITIAL_GROUP_NAMES.map((name) => ({
    id: createId("group"),
    name,
    visible: true,
    color: GROUP_COLORS[name],
  }));
}

export function getGroupByName(
  groups: readonly FixtureGroup[],
  name: InitialGroupName,
): FixtureGroup {
  const group = groups.find((entry) => entry.name === name);
  if (!group) {
    throw new Error(`Fixture group "${name}" was not found.`);
  }
  return group;
}

export function fixtureIdsInGroup(
  fixtures: readonly Fixture[],
  groupId: string,
): string[] {
  return fixtures
    .filter((fixture) => fixture.groupId === groupId)
    .map((fixture) => fixture.id);
}

export function isFixtureVisible(
  fixture: Fixture,
  groups: readonly FixtureGroup[],
): boolean {
  if (fixture.groupId === null) {
    return true;
  }

  const group = groups.find((entry) => entry.id === fixture.groupId);
  return group?.visible ?? true;
}

export function assignFixturesToGroup(
  fixtures: readonly Fixture[],
  fixtureIds: readonly string[],
  groupId: string | null,
): Fixture[] {
  const selected = new Set(fixtureIds);
  return fixtures.map((fixture) =>
    selected.has(fixture.id) ? { ...fixture, groupId } : fixture,
  );
}
