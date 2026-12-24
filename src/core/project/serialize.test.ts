import { describe, expect, it } from "vitest";
import { createLightingProject } from "@/core/project/createProject";
import {
  deserializeProject,
  deserializeProjectJson,
  serializeProject,
  serializeProjectJson,
} from "@/core/project/serialize";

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
    expect(restored.project.schemaVersion).toBe(2);
    expect(restored.project.audio).toBeNull();
    expect(restored.project.show.generated).toBeNull();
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
    expect(serializeProjectJson(createLightingProject("JSON Test")).includes("fls-project")).toBe(
      true,
    );
  });
});
