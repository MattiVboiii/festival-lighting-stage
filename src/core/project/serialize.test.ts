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
