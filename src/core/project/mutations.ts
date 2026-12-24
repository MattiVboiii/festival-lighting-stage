import { nowIso } from "@/core/ids";
import { cloneRgb, cloneVec3, type Rgb, type Vec3 } from "@/core/math";
import type { LightingProject } from "@/core/project/types";
import { assignFixturesToGroup } from "@/lighting/groups";
import type { Fixture, FixtureState } from "@/lighting/types";
import type { StageObject } from "@/stage/types";

function touch(project: LightingProject): LightingProject {
  return { ...project, updatedAt: nowIso() };
}

export function renameProject(project: LightingProject, name: string): LightingProject {
  const nextName = name.trim();
  if (!nextName) {
    return project;
  }

  return touch({ ...project, name: nextName });
}

export function updateFixture(
  project: LightingProject,
  fixtureId: string,
  updater: (fixture: Fixture) => Fixture,
): LightingProject {
  let changed = false;
  const fixtures = project.fixtures.map((fixture) => {
    if (fixture.id !== fixtureId) {
      return fixture;
    }
    changed = true;
    return updater(fixture);
  });

  return changed ? touch({ ...project, fixtures }) : project;
}

export function updateFixtures(
  project: LightingProject,
  fixtureIds: readonly string[],
  updater: (fixture: Fixture) => Fixture,
): LightingProject {
  const selected = new Set(fixtureIds);
  let changed = false;
  const fixtures = project.fixtures.map((fixture) => {
    if (!selected.has(fixture.id)) {
      return fixture;
    }
    changed = true;
    return updater(fixture);
  });

  return changed ? touch({ ...project, fixtures }) : project;
}

export function setFixtureName(
  project: LightingProject,
  fixtureId: string,
  name: string,
): LightingProject {
  const nextName = name.trim();
  if (!nextName) {
    return project;
  }

  return updateFixture(project, fixtureId, (fixture) => ({ ...fixture, name: nextName }));
}

export function setFixtureTransform(
  project: LightingProject,
  fixtureId: string,
  position: Vec3,
  rotation: Vec3,
): LightingProject {
  return updateFixture(project, fixtureId, (fixture) => ({
    ...fixture,
    position: cloneVec3(position),
    rotation: cloneVec3(rotation),
  }));
}

export function setFixtureState(
  project: LightingProject,
  fixtureId: string,
  patch: Partial<FixtureState>,
): LightingProject {
  return updateFixture(project, fixtureId, (fixture) => ({
    ...fixture,
    state: {
      ...fixture.state,
      ...patch,
      color: patch.color ? cloneRgb(patch.color) : fixture.state.color,
    },
  }));
}

export function setFixtureGroup(
  project: LightingProject,
  fixtureIds: readonly string[],
  groupId: string | null,
): LightingProject {
  if (groupId !== null && !project.groups.some((group) => group.id === groupId)) {
    return project;
  }

  return touch({
    ...project,
    fixtures: assignFixturesToGroup(project.fixtures, fixtureIds, groupId),
  });
}

export function setGroupVisibility(
  project: LightingProject,
  groupId: string,
  visible: boolean,
): LightingProject {
  let changed = false;
  const groups = project.groups.map((group) => {
    if (group.id !== groupId) {
      return group;
    }
    changed = true;
    return { ...group, visible };
  });

  return changed ? touch({ ...project, groups }) : project;
}

export function renameGroup(
  project: LightingProject,
  groupId: string,
  name: string,
): LightingProject {
  const nextName = name.trim();
  if (!nextName) {
    return project;
  }

  let changed = false;
  const groups = project.groups.map((group) => {
    if (group.id !== groupId) {
      return group;
    }
    changed = true;
    return { ...group, name: nextName };
  });

  return changed ? touch({ ...project, groups }) : project;
}

export function updateStageObject(
  project: LightingProject,
  objectId: string,
  updater: (object: StageObject) => StageObject,
): LightingProject {
  let changed = false;
  const objects = project.stage.objects.map((object) => {
    if (object.id !== objectId) {
      return object;
    }
    changed = true;
    return updater(object);
  });

  if (!changed) {
    return project;
  }

  return touch({
    ...project,
    stage: { ...project.stage, objects },
  });
}

export function setStageObjectTransform(
  project: LightingProject,
  objectId: string,
  position: Vec3,
  rotation: Vec3,
  scale: Vec3,
): LightingProject {
  return updateStageObject(project, objectId, (object) => ({
    ...object,
    position: cloneVec3(position),
    rotation: cloneVec3(rotation),
    scale: cloneVec3(scale),
  }));
}

export function setStageObjectName(
  project: LightingProject,
  objectId: string,
  name: string,
): LightingProject {
  const nextName = name.trim();
  if (!nextName) {
    return project;
  }

  return updateStageObject(project, objectId, (object) => ({ ...object, name: nextName }));
}

export function setColorChannel(color: Rgb, channel: keyof Rgb, value: number): Rgb {
  return { ...color, [channel]: value };
}
