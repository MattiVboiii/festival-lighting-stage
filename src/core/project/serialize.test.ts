import { createLightingProject } from "@/core/project/createProject";
import {
  deserializeProject,
  deserializeProjectJson,
  serializeProject,
  serializeProjectJson,
} from "@/core/project/serialize";
import { describe, expect, it } from "vitest";

describe("project serialization", () => {
  it("round-trips a project without losing fixture identity", () => {
    const project = createLightingProject("Serialize Test");
    const restored = deserializeProject(serializeProject(project));

    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }

    expect(restored.project.id).toBe(project.id);
    expect(restored.project.fixtures.map((fixture) => fixture.id)).toEqual(
      project.fixtures.map((fixture) => fixture.id),
    );
    expect(restored.project.audio).toBeNull();
    expect(restored.project.show.generated).toBeNull();
  });

  it("migrates schema version 1 projects", () => {
    const project = createLightingProject("Legacy");
    const legacy = {
      format: "fls-project",
      schemaVersion: 1,
      project: {
        ...project,
        schemaVersion: 1,
        show: { id: project.show.id, name: project.show.name, cues: [] },
        audio: undefined,
        analysis: undefined,
      },
    };

    const restored = deserializeProject(legacy);
    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }
    expect(restored.project.schemaVersion).toBe(4);
    expect(restored.project.audio).toBeNull();
    expect(restored.project.show.generated).toBeNull();
  });

  it("remounts schema version 2 template fixtures under the trusses", () => {
    const project = createLightingProject("Hang Test");
    const inverted = {
      format: "fls-project",
      schemaVersion: 2,
      project: {
        ...project,
        schemaVersion: 2,
        fixtures: project.fixtures.map((fixture) =>
          fixture.name === "Beam R1"
            ? {
                ...fixture,
                position: { x: -10, y: 12.55, z: 4.35 },
                rotation: { x: 180, y: 0, z: 0 },
              }
            : fixture,
        ),
      },
    };

    const restored = deserializeProject(inverted);
    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }

    const beam = restored.project.fixtures.find(
      (fixture) => fixture.name === "Beam R1",
    );
    const template = project.fixtures.find(
      (fixture) => fixture.name === "Beam R1",
    );
    expect(restored.project.schemaVersion).toBe(4);
    expect(beam?.position).toEqual(template?.position);
    expect(beam?.rotation).toEqual(template?.rotation);
  });

  it("supports schema version 3 trusses and remounts roof fixtures", () => {
    const project = createLightingProject("Rig Test");
    const legacyRig = {
      format: "fls-project",
      schemaVersion: 3,
      project: {
        ...project,
        schemaVersion: 3,
        stage: {
          ...project.stage,
          objects: project.stage.objects
            .filter((object) => object.name !== "Left Rear Truss")
            .map((object) =>
              object.name === "Upper Roof Truss"
                ? { ...object, position: { x: 0, y: 15.7, z: 0.4 } }
                : object,
            ),
        },
        fixtures: project.fixtures.map((fixture) =>
          fixture.name === "Beam U1"
            ? { ...fixture, position: { ...fixture.position, z: 0.4 } }
            : fixture,
        ),
      },
    };

    const restored = deserializeProject(legacyRig);
    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }

    const roof = restored.project.stage.objects.find(
      (object) => object.name === "Upper Roof Truss",
    );
    const rearSupport = restored.project.stage.objects.find(
      (object) => object.name === "Left Rear Truss",
    );
    const beam = restored.project.fixtures.find(
      (fixture) => fixture.name === "Beam U1",
    );
    const template = project.fixtures.find(
      (fixture) => fixture.name === "Beam U1",
    );

    expect(restored.project.schemaVersion).toBe(4);
    expect(roof?.position.z).toBe(
      project.stage.objects.find((object) => object.name === "Upper Roof Truss")
        ?.position.z,
    );
    expect(rearSupport).toBeDefined();
    expect(beam?.position).toEqual(template?.position);
  });

  it("rejects corrupted JSON and unsupported schemas", () => {
    expect(deserializeProjectJson("{not-json").ok).toBe(false);
    expect(
      deserializeProject({
        format: "fls-project",
        schemaVersion: 99,
        project: {},
      }).ok,
    ).toBe(false);
    expect(
      serializeProjectJson(createLightingProject("JSON Test")).includes(
        "fls-project",
      ),
    ).toBe(true);
  });
});
