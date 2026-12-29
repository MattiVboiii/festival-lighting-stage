import { analyzePcm } from "@/audio/analysis/analyzePcm";
import { createStructuredTrack, TEST_SAMPLE_RATE } from "@/audio/testFixtures";
import { createLightingProject } from "@/core/project/createProject";
import {
  deserializeProject,
  deserializeProjectJson,
  serializeProject,
  serializeProjectJson,
} from "@/core/project/serialize";
import { generateProjectShow } from "@/core/project/showMutations";
import { PROJECT_SCHEMA_VERSION } from "@/core/project/types";
import {
  DEFAULT_SHOW_SETTINGS,
  SHOW_SCHEMA_VERSION,
} from "@/lighting/show/types";
import { WAREHOUSE_RAVE_TEMPLATE_ID } from "@/stage/warehouseRave";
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
    expect(restored.project.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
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
    expect(restored.project.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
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
          fixture.name === "Beam D1"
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
      (fixture) => fixture.name === "Beam D1",
    );
    const template = project.fixtures.find(
      (fixture) => fixture.name === "Beam D1",
    );

    expect(restored.project.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
    expect(roof?.position.z).toBe(
      project.stage.objects.find((object) => object.name === "Upper Roof Truss")
        ?.position.z,
    );
    expect(rearSupport).toBeDefined();
    expect(beam?.position).toEqual(template?.position);
  });

  it("upgrades schema version 4 warehouse scenes and adds the new fixtures", () => {
    const project = createLightingProject("Warehouse Legacy", "warehouse-rave");
    const legacy = {
      format: "fls-project",
      schemaVersion: 4,
      project: {
        ...project,
        schemaVersion: 4,
        fixtures: project.fixtures.filter(
          (fixture) => fixture.type !== "laser",
        ),
        groups: project.groups.filter((group) => group.name !== "Lasers"),
        stage: {
          ...project.stage,
          objects: [
            ...project.stage.objects.filter(
              (object) => object.name !== "VIP Stair",
            ),
            {
              ...project.stage.objects[0]!,
              id: "stg_disco",
              name: "Disco Ball",
              kind: "prop",
            },
          ],
        },
      },
    };

    const restored = deserializeProject(legacy);
    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }

    expect(restored.project.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
    expect(
      restored.project.stage.objects.some(
        (object) => object.name === "Disco Ball",
      ),
    ).toBe(false);
    expect(
      restored.project.stage.objects.some(
        (object) => object.name === "VIP Stair",
      ),
    ).toBe(true);
    expect(
      restored.project.fixtures.some((fixture) => fixture.type === "laser"),
    ).toBe(true);
    expect(
      restored.project.fixtures.some((fixture) => fixture.type === "led-strip"),
    ).toBe(false);
  });

  it("drops schema version 5 roof LED strips from existing projects", () => {
    const project = createLightingProject("Warehouse Strips", "warehouse-rave");
    const withStrips = {
      format: "fls-project",
      schemaVersion: 5,
      project: {
        ...project,
        schemaVersion: 5,
        fixtures: [
          ...project.fixtures,
          {
            ...project.fixtures[0]!,
            id: "fx_strip_roof",
            name: "Strip Roof L1",
            type: "led-strip",
            profileId: "profile_led_strip",
          },
        ],
      },
    };

    const restored = deserializeProject(withStrips);
    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }

    expect(restored.project.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
    expect(
      restored.project.fixtures.some((fixture) => fixture.type === "led-strip"),
    ).toBe(false);
    expect(
      restored.project.fixtures.some((fixture) => fixture.type === "laser"),
    ).toBe(true);
  });

  it("regenerates a stale generated show onto held position looks", () => {
    const project = createLightingProject("Stale Show");
    const analysis = analyzePcm({
      samples: createStructuredTrack(),
      sampleRate: TEST_SAMPLE_RATE,
    });
    const withShow = generateProjectShow(
      { ...project, analysis },
      { ...DEFAULT_SHOW_SETTINGS, seed: 4 },
    );
    const generated = withShow.show.generated;
    expect(generated).not.toBeNull();
    if (!generated) {
      return;
    }

    const restored = deserializeProject({
      format: "fls-project",
      schemaVersion: PROJECT_SCHEMA_VERSION,
      project: {
        ...withShow,
        show: {
          ...withShow.show,
          generated: {
            ...generated,
            schemaVersion: 3,
          },
        },
      },
    });

    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }
    expect(restored.project.show.generated?.schemaVersion).toBe(
      SHOW_SCHEMA_VERSION,
    );
    expect(
      restored.project.show.generated?.effects.some(
        (effect) => effect.type === "position",
      ),
    ).toBe(true);
  });

  it("rebuilds schema version 7 warehouse stages without work crates", () => {
    const project = createLightingProject(
      "Warehouse Migrate",
      WAREHOUSE_RAVE_TEMPLATE_ID,
    );
    const restored = deserializeProject({
      format: "fls-project",
      schemaVersion: 7,
      project: {
        ...project,
        schemaVersion: 7,
        stage: {
          ...project.stage,
          objects: [
            ...project.stage.objects,
            {
              id: "obj_crate",
              name: "Left Flight Case 1",
              kind: "prop",
              position: { x: -20.4, y: 0.48, z: 26.2 },
              rotation: { x: 0, y: 0, z: 0 },
              size: { x: 1.5, y: 0.96, z: 0.85 },
              scale: { x: 1, y: 1, z: 1 },
            },
          ],
        },
      },
    });

    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }
    expect(restored.project.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
    expect(
      restored.project.stage.objects.map((object) => object.name),
    ).not.toContain("Left Flight Case 1");
    expect(
      restored.project.stage.objects.map((object) => object.name),
    ).toContain("Reference Person");
  });

  it("rebuilds schema version 8 Rotterdam rigs with spatial groups", () => {
    const project = createLightingProject("Dock Migrate", "rotterdam-dock");
    const restored = deserializeProject({
      format: "fls-project",
      schemaVersion: 8,
      project: {
        ...project,
        schemaVersion: 8,
        stage: {
          ...project.stage,
          objects: [
            ...project.stage.objects,
            {
              id: "obj_delay_barrier",
              name: "Delay Crowd Barrier",
              kind: "ground-element",
              position: { x: 0, y: 0.59, z: -30 },
              rotation: { x: 0, y: 0, z: 0 },
              size: { x: 28, y: 1.18, z: 0.16 },
              scale: { x: 1, y: 1, z: 1 },
            },
          ],
        },
        groups: [
          ...project.groups,
          {
            id: "group_legacy_beams",
            name: "Rear Beams",
            visible: true,
            color: "#5eb0ff",
          },
        ],
      },
    });

    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }
    expect(restored.project.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
    expect(
      restored.project.stage.objects.map((object) => object.name),
    ).not.toContain("Delay Crowd Barrier");
    expect(restored.project.groups.map((group) => group.name)).not.toContain(
      "Rear Beams",
    );
    expect(
      restored.project.fixtures.some((fixture) =>
        fixture.name.startsWith("Beam Spine"),
      ),
    ).toBe(true);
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
