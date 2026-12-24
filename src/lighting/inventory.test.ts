import { createLightingProject } from "@/core/project/createProject";
import { hangYUnderTruss, TOTAL_FIXTURE_COUNT } from "@/lighting/inventory";
import { MOVING_HEAD_CLAMP_HOOK_Y } from "@/lighting/movingHead";
import { WAREHOUSE_FIXTURE_COUNT } from "@/lighting/warehousePlacements";
import { TRUSS_SECTION } from "@/stage/edmMainstage";
import { TEMPLATE_2_ID } from "@/stage/templates";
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
    const upper = trusses.find((object) => object.name === "Upper Roof Truss");
    const front = trusses.find(
      (object) => object.name === "Front Lighting Truss",
    );

    expect(project.fixtures).toHaveLength(TOTAL_FIXTURE_COUNT);
    expect(rear).toBeDefined();
    expect(upper).toBeDefined();
    expect(front).toBeDefined();
    if (!rear || !upper || !front) {
      return;
    }

    const expectedRearY = hangYUnderTruss(rear.position.y);
    const expectedUpperY = hangYUnderTruss(upper.position.y);
    const expectedFrontY = hangYUnderTruss(front.position.y);
    const trussBottom = (trussY: number) => trussY - TRUSS_SECTION / 2;

    for (const fixture of project.fixtures) {
      if (fixture.name.startsWith("Beam R")) {
        expect(fixture.position.y).toBe(expectedRearY);
        expect(fixture.position.z).toBe(rear.position.z);
        expect(fixture.rotation).toEqual({ x: 0, y: 180, z: 0 });
        expect(fixture.position.y + MOVING_HEAD_CLAMP_HOOK_Y).toBeCloseTo(
          trussBottom(rear.position.y),
        );
      }
      if (fixture.name.startsWith("Beam U")) {
        expect(fixture.position.y).toBe(expectedUpperY);
        expect(fixture.position.z).toBe(upper.position.z);
        expect(fixture.rotation.x).toBe(0);
      }
      if (fixture.name.startsWith("Spot F")) {
        expect(fixture.position.y).toBe(expectedFrontY);
        expect(fixture.position.z).toBe(front.position.z);
        expect(fixture.rotation).toEqual({ x: 0, y: 0, z: 0 });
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
      entry.name.startsWith("Wash L"),
    )) {
      expect(fixture.position.x).toBeGreaterThan(leftInner);
      expect(fixture.rotation).toEqual({ x: 0, y: 90, z: 0 });
    }

    for (const fixture of project.fixtures.filter((entry) =>
      entry.name.startsWith("Wash R"),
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
      }
    }
  });
});
