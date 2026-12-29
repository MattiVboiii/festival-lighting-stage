import {
  createRotterdamDock,
  ROTTERDAM_DOCK_TEMPLATE_ID,
  ROTTERDAM_HALL_HEIGHT,
  ROTTERDAM_STAGE_TOP,
  ROTTERDAM_STAGE_WIDTH,
} from "@/stage/rotterdamDock";
import { describe, expect, it } from "vitest";

describe("Rotterdam dock hall scene", () => {
  it("builds a high-ceiling dock hall with a huge stage and flown PA", () => {
    const stage = createRotterdamDock();
    const names = stage.objects.map((object) => object.name);

    expect(stage.templateId).toBe(ROTTERDAM_DOCK_TEMPLATE_ID);
    expect(names).toEqual(
      expect.arrayContaining([
        "Dock Plate Floor",
        "Dock Hall Ceiling",
        "Left Dock Wall",
        "Right Dock Wall",
        "Main Stage Deck",
        "Stage LED Wall",
        "Left Main Hang Array",
        "Right Delay Hang Array",
        "Stage Rear Lighting Truss",
        "Hall Mid Lighting Truss",
        "Hall Rear Lighting Truss",
        "Left Ceiling Longitudinal Truss",
        "Center Ceiling Lighting Truss",
        "Left Side Catwalk",
        "Center Hang Front Truss",
        "Left Dock Column 1",
        "Roof Portal Truss 1",
        "Front Crowd Barrier",
        "Crowd Control Floor",
        "Reference Person",
      ]),
    );
    expect(stage.objects.length).toBeGreaterThan(70);
    expect(names).not.toContain("Left HVAC Duct");
    expect(names).not.toContain("Left Practical Lamp");
    expect(names).not.toContain("Right Work Crate");
    expect(names).not.toContain("Rear Exit Sign");
    expect(names).not.toContain("Left Dock Pillar 1");
    expect(names).not.toContain("Delay Crowd Barrier");

    const ceiling = stage.objects.find(
      (object) => object.name === "Dock Hall Ceiling",
    );
    const warehouseCeilingLimit = 16;
    expect(ceiling?.position.y).toBeGreaterThan(ROTTERDAM_HALL_HEIGHT);
    expect(ROTTERDAM_HALL_HEIGHT).toBeGreaterThan(warehouseCeilingLimit);

    const stageDeck = stage.objects.find(
      (object) => object.name === "Main Stage Deck",
    );
    expect(stageDeck?.size.x).toBe(ROTTERDAM_STAGE_WIDTH);
    expect(stageDeck?.size.y).toBe(ROTTERDAM_STAGE_TOP);
    expect(ROTTERDAM_STAGE_WIDTH).toBeGreaterThan(40);
    expect(ROTTERDAM_STAGE_TOP).toBeGreaterThan(2.2);
    expect(
      stage.objects.filter((object) => object.name.endsWith("Hang Array"))
        .length,
    ).toBe(6);
  });
});
