import { createId } from "@/core/ids";
import type { Fixture, FixtureGroup, FixtureType } from "@/lighting/types";

export const INITIAL_GROUP_NAMES = [
  "Front Moving Heads",
  "Rear Beams",
  "Wash Fixtures",
  "LED Bars",
  "LED Strips",
  "Lasers",
  "Blinders",
  "Strobes",
] as const;

export type InitialGroupName = (typeof INITIAL_GROUP_NAMES)[number];

const GROUP_COLORS: Record<InitialGroupName, string> = {
  "Front Moving Heads": "#e0b15a",
  "Rear Beams": "#5eb0ff",
  "Wash Fixtures": "#e36ad4",
  "LED Bars": "#3ecfcf",
  "LED Strips": "#7dd3fc",
  Lasers: "#4ade80",
  Blinders: "#f0c36a",
  Strobes: "#f4f4f5",
};

export function groupNameForFixtureType(type: FixtureType): InitialGroupName {
  switch (type) {
    case "moving-head-spot":
      return "Front Moving Heads";
    case "moving-head-beam":
      return "Rear Beams";
    case "moving-head-wash":
      return "Wash Fixtures";
    case "led-bar":
      return "LED Bars";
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
  return fixtures.filter((fixture) => fixture.groupId === groupId).map((fixture) => fixture.id);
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
