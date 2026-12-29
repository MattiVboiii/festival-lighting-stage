import { createLightingProject } from "@/core/project/createProject";
import {
  BLINDER_HEIGHT,
  MOVING_HEAD_HEIGHT,
  PERSON_HEIGHT,
} from "@/lighting/fixtureScale";
import { hangYUnderTruss, TOTAL_FIXTURE_COUNT } from "@/lighting/inventory";
import { MOVING_HEAD_CLAMP_HOOK_Y } from "@/lighting/movingHead";
import { ROTTERDAM_FIXTURE_COUNT } from "@/lighting/rotterdamPlacements";
import { WAREHOUSE_FIXTURE_COUNT } from "@/lighting/warehousePlacements";
import { TRUSS_SECTION } from "@/stage/edmMainstage";
import { TEMPLATE_2_ID, TEMPLATE_3_ID } from "@/stage/templates";
import { describe, expect, it } from "vitest";

describe("fixture inventory placement", () => {
  it("hangs overhead moving heads under the lighting trusses", () => {
    const project = createLightingProject("Placement Test");
    const trusses = project.stage.objects.filter(
      (object) => object.kind === "truss",
    );
    const rear = trusses.find(
      (object) => object.name === "Rear Lighting Truss",
    );
    const dancefloor = trusses.find(
      (object) => object.name === "Dancefloor Lighting Truss",
    );
    const front = trusses.find(
      (object) => object.name === "Front Lighting Truss",
    );

    expect(project.fixtures).toHaveLength(TOTAL_FIXTURE_COUNT);
    expect(
      project.fixtures.filter((fixture) => fixture.type === "moving-head-spot"),
    ).toHaveLength(4);
    expect(rear).toBeDefined();
    expect(dancefloor).toBeDefined();
    expect(front).toBeDefined();
    if (!rear || !dancefloor || !front) {
      return;
    }

    const expectedRearY = hangYUnderTruss(rear.position.y);
    const expectedDanceY = hangYUnderTruss(dancefloor.position.y);
    const expectedFrontY = hangYUnderTruss(front.position.y);
    const trussBottom = (trussY: number) => trussY - TRUSS_SECTION / 2;

    for (const fixture of project.fixtures) {
      if (/^Beam R\d/.test(fixture.name)) {
        expect(fixture.position.y).toBe(expectedRearY);
        expect(fixture.position.z).toBe(rear.position.z);
        expect(fixture.rotation).toEqual({ x: 0, y: 180, z: 0 });
        expect(fixture.position.y + MOVING_HEAD_CLAMP_HOOK_Y).toBeCloseTo(
          trussBottom(rear.position.y),
        );
      }
      if (fixture.name.startsWith("Beam D")) {
        expect(fixture.position.y).toBe(expectedDanceY);
        expect(fixture.position.z).toBe(dancefloor.position.z);
        expect(fixture.rotation.x).toBe(0);
      }
      if (fixture.name.startsWith("Spot F")) {
        expect(fixture.position.y).toBe(expectedFrontY);
        expect(fixture.position.z).toBe(front.position.z);
        expect(fixture.rotation).toEqual({ x: 0, y: 0, z: 0 });
        expect(fixture.state.tilt).toBeGreaterThan(20);
      }
    }
  });

  it("mounts wash fixtures on the inner tower faces", () => {
    const project = createLightingProject("Wash Placement");
    const leftTower = project.stage.objects.find(
      (object) => object.name === "Left Stage Tower",
    );
    const rightTower = project.stage.objects.find(
      (object) => object.name === "Right Stage Tower",
    );
    expect(leftTower).toBeDefined();
    expect(rightTower).toBeDefined();
    if (!leftTower || !rightTower) {
      return;
    }

    const leftInner = leftTower.position.x + leftTower.size.x / 2;
    const rightInner = rightTower.position.x - rightTower.size.x / 2;

    for (const fixture of project.fixtures.filter((entry) =>
      /^Wash L\d/.test(entry.name),
    )) {
      expect(fixture.position.x).toBeGreaterThan(leftInner);
      expect(fixture.rotation).toEqual({ x: 0, y: 90, z: 0 });
    }

    for (const fixture of project.fixtures.filter((entry) =>
      /^Wash R\d/.test(entry.name),
    )) {
      expect(fixture.position.x).toBeLessThan(rightInner);
      expect(fixture.rotation).toEqual({ x: 0, y: -90, z: 0 });
    }
  });

  it("hangs warehouse beams under the hall lighting trusses", () => {
    const project = createLightingProject("Warehouse Placement", TEMPLATE_2_ID);
    const rear = project.stage.objects.find(
      (object) => object.name === "Rear Lighting Truss",
    );
    const mid = project.stage.objects.find(
      (object) => object.name === "Mid Hall Lighting Truss",
    );
    const booth = project.stage.objects.find(
      (object) => object.name === "Booth Lighting Truss",
    );

    expect(project.fixtures).toHaveLength(WAREHOUSE_FIXTURE_COUNT);
    expect(
      project.fixtures.filter((fixture) => fixture.type === "moving-head-spot"),
    ).toHaveLength(4);
    expect(rear).toBeDefined();
    expect(mid).toBeDefined();
    expect(booth).toBeDefined();
    if (!rear || !mid || !booth) {
      return;
    }

    for (const fixture of project.fixtures) {
      if (fixture.name.startsWith("Beam Rear")) {
        expect(fixture.position.y).toBe(hangYUnderTruss(rear.position.y));
        expect(fixture.position.z).toBe(rear.position.z);
      }
      if (fixture.name.startsWith("Beam Mid")) {
        expect(fixture.position.y).toBe(hangYUnderTruss(mid.position.y));
        expect(fixture.position.z).toBe(mid.position.z);
      }
      if (fixture.name.startsWith("Spot Booth")) {
        expect(fixture.position.y).toBe(hangYUnderTruss(booth.position.y));
        expect(fixture.position.z).toBe(booth.position.z);
        expect(fixture.rotation).toEqual({ x: 0, y: 0, z: 0 });
      }
    }
  });

  it("places Rotterdam stage, ceiling, and wall fixtures", () => {
    const project = createLightingProject("Dock Placement", TEMPLATE_3_ID);
    const stageRear = project.stage.objects.find(
      (object) => object.name === "Stage Rear Lighting Truss",
    );
    const hallMid = project.stage.objects.find(
      (object) => object.name === "Hall Mid Lighting Truss",
    );
    const stageFront = project.stage.objects.find(
      (object) => object.name === "Stage Front Lighting Truss",
    );

    expect(project.fixtures).toHaveLength(ROTTERDAM_FIXTURE_COUNT);
    expect(
      project.fixtures.filter((fixture) => fixture.type === "moving-head-spot"),
    ).toHaveLength(4);
    expect(stageRear).toBeDefined();
    expect(hallMid).toBeDefined();
    expect(stageFront).toBeDefined();
    if (!stageRear || !hallMid || !stageFront) {
      return;
    }

    for (const fixture of project.fixtures) {
      if (fixture.name.startsWith("Beam Stage")) {
        expect(fixture.position.y).toBe(hangYUnderTruss(stageRear.position.y));
        expect(fixture.position.z).toBe(stageRear.position.z);
      }
      if (fixture.name.startsWith("Beam Hall Mid")) {
        expect(fixture.position.y).toBe(hangYUnderTruss(hallMid.position.y));
        expect(fixture.position.z).toBe(hallMid.position.z);
      }
      if (fixture.name.startsWith("Spot Stage")) {
        expect(fixture.position.y).toBe(hangYUnderTruss(stageFront.position.y));
        expect(fixture.position.z).toBe(stageFront.position.z);
      }
    }

    const wallWashes = project.fixtures.filter((fixture) =>
      fixture.name.startsWith("Wash Wall"),
    );
    const wallStrips = project.fixtures.filter(
      (fixture) => fixture.type === "led-strip",
    );
    expect(wallWashes).toHaveLength(8);
    expect(wallStrips).toHaveLength(12);
    expect(wallStrips.every((fixture) => Math.abs(fixture.position.x) > 34)).toBe(
      true,
    );
    expect(wallWashes.every((fixture) => fixture.position.y > 12)).toBe(true);
    expect(
      wallStrips
        .filter((fixture) => fixture.name.includes("Low"))
        .every((fixture) => fixture.position.y > 10),
    ).toBe(true);
    expect(
      project.fixtures.some((fixture) => fixture.name.startsWith("Bar Ceiling")),
    ).toBe(true);
    expect(
      project.fixtures.some((fixture) => fixture.name.startsWith("Beam Center")),
    ).toBe(true);
    expect(
      project.fixtures.some((fixture) => fixture.name.startsWith("Beam Spine")),
    ).toBe(true);
  });

  it("keeps blinder scale near half a person and fills lighting trusses", () => {
    expect(BLINDER_HEIGHT).toBeGreaterThan(PERSON_HEIGHT * 0.45);
    expect(BLINDER_HEIGHT).toBeLessThan(PERSON_HEIGHT * 0.55);
    expect(Math.abs(BLINDER_HEIGHT - MOVING_HEAD_HEIGHT)).toBeLessThan(0.08);

    for (const templateId of [undefined, TEMPLATE_2_ID, TEMPLATE_3_ID] as const) {
      const project = createLightingProject("Truss Fill", templateId);
      const lightingTrusses = project.stage.objects.filter(
        (object) =>
          object.kind === "truss" &&
          object.size.y <= 0.6 &&
          !object.name.includes("Support") &&
          !object.name.includes("Motor"),
      );

      expect(lightingTrusses.length).toBeGreaterThan(4);
      for (const truss of lightingTrusses) {
        const alongX = truss.size.x >= truss.size.z;
        const occupied = project.fixtures.some((fixture) => {
          const dx = Math.abs(fixture.position.x - truss.position.x);
          const dz = Math.abs(fixture.position.z - truss.position.z);
          const dy = Math.abs(fixture.position.y - truss.position.y);
          if (dy > 1.4) {
            return false;
          }
          if (alongX) {
            return dz < 0.9 && dx <= truss.size.x / 2 + 0.4;
          }
          return dx < 0.9 && dz <= truss.size.z / 2 + 0.4;
        });
        expect(occupied, `${project.stage.templateId} ${truss.name}`).toBe(true);
      }
    }
  });
});
