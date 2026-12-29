import { createEdmMainstage, EDM_ROOF_Y } from "@/stage/edmMainstage";
import { describe, expect, it } from "vitest";

function objectByName(name: string) {
  const stage = createEdmMainstage();
  const object = stage.objects.find((entry) => entry.name === name);
  expect(object).toBeDefined();
  return object;
}

function topY(name: string): number {
  const object = objectByName(name);
  if (!object) {
    return 0;
  }
  return object.position.y + object.size.y / 2;
}

describe("EDM mainstage rig", () => {
  it("lands every roof and lighting truss on a support", () => {
    const stage = createEdmMainstage();
    const names = stage.objects.map((object) => object.name);

    expect(names).toEqual(
      expect.arrayContaining([
        "Left Rear Truss",
        "Right Rear Truss",
        "Left Mid Support",
        "Right Mid Support",
        "Front Roof Truss",
        "Rear Roof Truss",
        "Left Roof Rail",
        "Right Roof Rail",
      ]),
    );

    expect(topY("Left Stage Tower")).toBeCloseTo(EDM_ROOF_Y);
    expect(topY("Right Stage Tower")).toBeCloseTo(EDM_ROOF_Y);
    expect(topY("Left Vertical Truss")).toBeCloseTo(EDM_ROOF_Y);
    expect(topY("Right Vertical Truss")).toBeCloseTo(EDM_ROOF_Y);
    expect(topY("Left Rear Truss")).toBeCloseTo(EDM_ROOF_Y);
    expect(topY("Right Rear Truss")).toBeCloseTo(EDM_ROOF_Y);
    expect(topY("Left Mid Support")).toBeCloseTo(14.2);
    expect(topY("Right Mid Support")).toBeCloseTo(14.2);
    expect(objectByName("Main Deck")?.size.x).toBeGreaterThan(32);
    expect(objectByName("Main Deck")?.size.y).toBeGreaterThan(2.2);
    expect(objectByName("Front Crowd Barrier")).toBeDefined();
    expect(names).not.toContain("Delay Crowd Barrier");
    expect(objectByName("Reference Person")?.size.y).toBeCloseTo(1.75);

    const roof = objectByName("Upper Roof Truss");
    const tower = objectByName("Left Stage Tower");
    expect(roof?.position.z).toBe(tower?.position.z);
    expect(roof?.position.y).toBe(EDM_ROOF_Y);
  });
});
