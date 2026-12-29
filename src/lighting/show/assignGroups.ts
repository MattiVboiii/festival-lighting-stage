import { INITIAL_GROUP_NAMES } from "@/lighting/groups";
import type {
  ShowFixtureGroupAssignment,
  ShowGroupRole,
} from "@/lighting/show/types";
import type { Fixture, FixtureGroup, FixtureType } from "@/lighting/types";

const ROLE_BY_GROUP_NAME: Record<
  (typeof INITIAL_GROUP_NAMES)[number],
  ShowGroupRole
> = {
  "Front Moving Heads": "front-moving-heads",
  "Stage Beams": "rear-beams",
  "Hall Beams": "rear-beams",
  "Delay Beams": "rear-beams",
  "Stage Washes": "wash",
  "Hall Washes": "wash",
  "Side Washes": "wash",
  "Stage LED Bars": "led-bars",
  "Hall LED Bars": "led-bars",
  "Side LED Bars": "led-bars",
  "LED Strips": "led-strips",
  Lasers: "lasers",
  Blinders: "blinders",
  Strobes: "strobes",
};

const ROLE_BY_TYPE: Record<FixtureType, ShowGroupRole> = {
  "moving-head-spot": "front-moving-heads",
  "moving-head-beam": "rear-beams",
  "moving-head-wash": "wash",
  "led-bar": "led-bars",
  "led-strip": "led-strips",
  laser: "lasers",
  blinder: "blinders",
  strobe: "strobes",
};

function roleForGroup(group: FixtureGroup, fixtures: Fixture[]): ShowGroupRole {
  if (group.name in ROLE_BY_GROUP_NAME) {
    return ROLE_BY_GROUP_NAME[
      group.name as (typeof INITIAL_GROUP_NAMES)[number]
    ];
  }

  const members = fixtures.filter((fixture) => fixture.groupId === group.id);
  const counts = new Map<ShowGroupRole, number>();
  for (const fixture of members) {
    const role = ROLE_BY_TYPE[fixture.type];
    counts.set(role, (counts.get(role) ?? 0) + 1);
  }

  let best: ShowGroupRole = "other";
  let bestCount = 0;
  for (const [role, count] of counts) {
    if (count > bestCount) {
      best = role;
      bestCount = count;
    }
  }
  return best;
}

export function assignShowFixtureGroups(
  fixtures: readonly Fixture[],
  groups: readonly FixtureGroup[],
): ShowFixtureGroupAssignment[] {
  const assignments: ShowFixtureGroupAssignment[] = [];
  const claimed = new Set<string>();

  for (const group of groups) {
    const members = fixtures.filter((fixture) => fixture.groupId === group.id);
    if (members.length === 0) {
      continue;
    }
    members.forEach((fixture) => claimed.add(fixture.id));
    assignments.push({
      role: roleForGroup(group, [...fixtures]),
      groupId: group.id,
      groupName: group.name,
      fixtureIds: members.map((fixture) => fixture.id),
      fixtureTypes: [...new Set(members.map((fixture) => fixture.type))],
    });
  }

  const ungrouped = fixtures.filter((fixture) => !claimed.has(fixture.id));
  const byRole = new Map<ShowGroupRole, Fixture[]>();
  for (const fixture of ungrouped) {
    const role = ROLE_BY_TYPE[fixture.type];
    const list = byRole.get(role) ?? [];
    list.push(fixture);
    byRole.set(role, list);
  }

  for (const [role, members] of byRole) {
    assignments.push({
      role,
      groupId: null,
      groupName: role,
      fixtureIds: members.map((fixture) => fixture.id),
      fixtureTypes: [...new Set(members.map((fixture) => fixture.type))],
    });
  }

  return assignments;
}

export function fixturesForRole(
  assignments: readonly ShowFixtureGroupAssignment[],
  role: ShowGroupRole,
): string[] {
  return assignments
    .filter((entry) => entry.role === role)
    .flatMap((entry) => entry.fixtureIds);
}
