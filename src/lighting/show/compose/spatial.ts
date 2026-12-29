import type { Fixture } from "@/lighting/types";
import type {
  GroupChoreoRole,
  ShowGroupRole,
  SpatialMotionMode,
} from "@/lighting/show/types";
import type { ShowFixtureGroupAssignment } from "@/lighting/show/types";

export interface StageRegion {
  left: string[];
  right: string[];
  center: string[];
  front: string[];
  rear: string[];
}

export function classifyStageRegions(
  fixtures: readonly Fixture[],
  fixtureIds: readonly string[],
): StageRegion {
  const selected = fixtures.filter((fixture) => fixtureIds.includes(fixture.id));
  return {
    left: selected.filter((fixture) => fixture.position.x < -0.6).map((f) => f.id),
    right: selected.filter((fixture) => fixture.position.x > 0.6).map((f) => f.id),
    center: selected
      .filter((fixture) => Math.abs(fixture.position.x) <= 0.6)
      .map((f) => f.id),
    front: selected.filter((fixture) => fixture.position.z < 0.4).map((f) => f.id),
    rear: selected.filter((fixture) => fixture.position.z >= 0.4).map((f) => f.id),
  };
}

export function chooseSpatialMode(input: {
  seedUnit: number;
  scene: string;
  previous?: SpatialMotionMode;
}): SpatialMotionMode {
  const modes: SpatialMotionMode[] =
    input.scene === "sparse" || input.scene === "vocal"
      ? ["symmetry", "layered", "mirror"]
      : input.scene === "drop"
        ? ["oppose", "converge", "diverge", "symmetry", "sequential"]
        : ["mirror", "layered", "sequential", "symmetry", "oppose"];
  const start = Math.floor(input.seedUnit * modes.length) % modes.length;
  for (let offset = 0; offset < modes.length; offset += 1) {
    const mode = modes[(start + offset) % modes.length] ?? "symmetry";
    if (mode !== input.previous) {
      return mode;
    }
  }
  return modes[start] ?? "symmetry";
}

export function assignGroupRoles(input: {
  assignments: readonly ShowFixtureGroupAssignment[];
  scene: string;
  vocal: number;
  energy: number;
  dropIndex: number;
  seedUnit: number;
}): Array<{ role: ShowGroupRole; assignment: GroupChoreoRole; fixtureIds: string[] }> {
  const rotate = Math.floor(input.seedUnit * 5 + input.dropIndex) % 3;
  return input.assignments.map((entry) => {
    let assignment: GroupChoreoRole = "inactive";
    if (entry.role === "rear-beams") {
      assignment =
        input.scene === "sparse"
          ? input.seedUnit > 0.45
            ? "atmosphere"
            : "primary-movement"
          : input.scene === "vocal"
            ? "background"
            : "primary-movement";
    } else if (entry.role === "front-moving-heads") {
      assignment =
        input.vocal > 0.32 || input.scene === "vocal" || input.scene === "break"
          ? "primary-movement"
          : input.scene === "drop"
            ? rotate === 0
              ? "secondary-movement"
              : "rhythm-accent"
            : input.scene === "sparse"
              ? "inactive"
              : "secondary-movement";
    } else if (entry.role === "wash") {
      assignment =
        input.scene === "drop" ? "atmosphere" : "background";
    } else if (entry.role === "lasers") {
      assignment =
        input.scene === "drop" && input.vocal < 0.45
          ? rotate === 2
            ? "secondary-movement"
            : "main-impact"
          : "inactive";
    } else if (entry.role === "led-bars" || entry.role === "led-strips") {
      assignment =
        input.scene === "sparse" ? "background" : "rhythm-accent";
    } else if (entry.role === "blinders") {
      assignment = input.scene === "drop" || input.scene === "build" ? "main-impact" : "inactive";
    } else if (entry.role === "strobes") {
      assignment = input.scene === "drop" ? "rhythm-accent" : "inactive";
    }
    if (
      input.scene !== "drop" &&
      input.energy < 0.2 &&
      assignment === "primary-movement" &&
      entry.role !== "wash"
    ) {
      assignment = "atmosphere";
    }
    return {
      role: entry.role,
      assignment,
      fixtureIds: assignment === "inactive" ? [] : entry.fixtureIds,
    };
  });
}

export function sliceIdsByRegion(
  fixtures: readonly Fixture[],
  ids: string[],
  slice: "all" | "odd" | "even" | "left" | "right",
): string[] {
  const ordered = fixtures
    .filter((fixture) => ids.includes(fixture.id))
    .sort((a, b) => a.position.x - b.position.x || a.position.z - b.position.z);
  if (ordered.length <= 2 || slice === "all") {
    return ordered.map((fixture) => fixture.id);
  }
  if (slice === "left") {
    return ordered.filter((fixture) => fixture.position.x <= 0).map((f) => f.id);
  }
  if (slice === "right") {
    return ordered.filter((fixture) => fixture.position.x > 0).map((f) => f.id);
  }
  return ordered
    .filter((_, index) => (slice === "odd" ? index % 2 === 1 : index % 2 === 0))
    .map((fixture) => fixture.id);
}
