import {
  createWarehouseRave,
  WAREHOUSE_HALL_HEIGHT,
  WAREHOUSE_RAVE_TEMPLATE_ID,
  WAREHOUSE_STAGE_TOP,
  WAREHOUSE_STAGE_WIDTH,
} from "@/stage/warehouseRave";
import { describe, expect, it } from "vitest";

describe("warehouse rave scene", () => {
  it("builds a full industrial hall around a raised stage", () => {
    const stage = createWarehouseRave();
    const names = stage.objects.map((object) => object.name);

    expect(stage.templateId).toBe(WAREHOUSE_RAVE_TEMPLATE_ID);
    expect(names).toEqual(
      expect.arrayContaining([
        "Concrete Dancefloor",
        "Warehouse Ceiling",
        "Left Warehouse Wall",
        "Right Warehouse Wall",
        "Rear Warehouse Wall",
        "Loading Bay Shutter",
        "Left Pillar 1",
        "Right Pillar 8",
        "DJ Booth",
        "Main Stage Deck",
        "Booth LED Backdrop",
        "Left Speaker Stack",
        "Right Flown Array",
        "VIP Mezzanine",
        "VIP Stair",
        "Rear Lighting Truss",
        "Front Dancefloor Truss",
        "Rear Delay Lighting Truss",
        "Left Longitudinal Truss",
        "Front Crowd Barrier",
        "Crowd Control Floor",
        "Center Ceiling Lighting Truss",
        "Reference Person",
      ]),
    );
    expect(stage.objects.length).toBeGreaterThan(70);
    expect(names).not.toContain("Disco Ball");
    expect(names).not.toContain("Disco Ball Motor");
    expect(names).not.toContain("Left Practical Lamp");
    expect(names).not.toContain("Right Work Crate");
    expect(names).not.toContain("Rear Exit Sign");
    expect(names).not.toContain("Left Flight Case 1");
    expect(names).not.toContain("Dock Pallet Stack");
    expect(names).not.toContain("Delay Crowd Barrier");

    const ceiling = stage.objects.find(
      (object) => object.name === "Warehouse Ceiling",
    );
    expect(ceiling?.position.y).toBeGreaterThan(WAREHOUSE_HALL_HEIGHT);

    const deck = stage.objects.find(
      (object) => object.name === "Main Stage Deck",
    );
    expect(deck?.size.x).toBe(WAREHOUSE_STAGE_WIDTH);
    expect(deck?.size.y).toBe(WAREHOUSE_STAGE_TOP);
    expect(WAREHOUSE_STAGE_TOP).toBeGreaterThan(1.6);
    expect(WAREHOUSE_STAGE_WIDTH).toBeGreaterThan(18);
  });
});
