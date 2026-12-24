import { createWarehouseRave, WAREHOUSE_HALL_HEIGHT, WAREHOUSE_RAVE_TEMPLATE_ID } from "@/stage/warehouseRave";
import { describe, expect, it } from "vitest";

describe("warehouse rave scene", () => {
  it("builds a full industrial hall around the DJ island", () => {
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
        "Booth LED Backdrop",
        "Left Speaker Stack",
        "Right Flown Array",
        "VIP Mezzanine",
        "VIP Stair",
        "Rear Lighting Truss",
        "Front Dancefloor Truss",
        "Left Longitudinal Truss",
      ]),
    );
    expect(stage.objects.length).toBeGreaterThan(70);
    expect(names).not.toContain("Disco Ball");
    expect(names).not.toContain("Disco Ball Motor");

    const ceiling = stage.objects.find((object) => object.name === "Warehouse Ceiling");
    expect(ceiling?.position.y).toBeGreaterThan(WAREHOUSE_HALL_HEIGHT);
  });
});
