import { createId } from "@/core/ids";
import { UNIT_SCALE, vec3 } from "@/core/math";
import type { Stage, StageObject, StageObjectKind } from "@/stage/types";

export const EDM_MAINSTAGE_TEMPLATE_ID = "edm-mainstage";

interface StageSpec {
  name: string;
  kind: StageObjectKind;
  position: ReturnType<typeof vec3>;
  size: ReturnType<typeof vec3>;
  rotation?: ReturnType<typeof vec3>;
}

const STAGE_SPECS: StageSpec[] = [
  {
    name: "Main Deck",
    kind: "deck",
    position: vec3(0, 1.0, 0),
    size: vec3(28, 2.0, 16),
  },
  {
    name: "Center LED Wall",
    kind: "led-wall",
    position: vec3(0, 8.4, 6.7),
    size: vec3(16.4, 8.2, 0.45),
  },
  {
    name: "Left LED Screen",
    kind: "side-screen",
    position: vec3(-13.2, 7.2, 3.4),
    size: vec3(7.6, 5.6, 0.4),
    rotation: vec3(0, 18, 0),
  },
  {
    name: "Right LED Screen",
    kind: "side-screen",
    position: vec3(13.2, 7.2, 3.4),
    size: vec3(7.6, 5.6, 0.4),
    rotation: vec3(0, -18, 0),
  },
  {
    name: "DJ Platform",
    kind: "dj-platform",
    position: vec3(0, 2.28, 1.7),
    size: vec3(6.4, 0.56, 3.6),
  },
  {
    name: "Left Stage Tower",
    kind: "tower",
    position: vec3(-12.6, 8.1, 1.8),
    size: vec3(2.6, 12.2, 2.6),
  },
  {
    name: "Right Stage Tower",
    kind: "tower",
    position: vec3(12.6, 8.1, 1.8),
    size: vec3(2.6, 12.2, 2.6),
  },
  {
    name: "Upper Roof Truss",
    kind: "truss",
    position: vec3(0, 15.7, 0.4),
    size: vec3(24.5, 0.5, 0.5),
  },
  {
    name: "Front Lighting Truss",
    kind: "truss",
    position: vec3(0, 11.9, -6.4),
    size: vec3(26.5, 0.5, 0.5),
  },
  {
    name: "Rear Lighting Truss",
    kind: "truss",
    position: vec3(0, 12.9, 4.35),
    size: vec3(24.0, 0.5, 0.5),
  },
  {
    name: "Mid Lighting Truss",
    kind: "truss",
    position: vec3(0, 13.6, -1.6),
    size: vec3(22.0, 0.5, 0.5),
  },
  {
    name: "Left Vertical Truss",
    kind: "truss",
    position: vec3(-13.4, 8.0, -6.4),
    size: vec3(0.5, 12.0, 0.5),
  },
  {
    name: "Right Vertical Truss",
    kind: "truss",
    position: vec3(13.4, 8.0, -6.4),
    size: vec3(0.5, 12.0, 0.5),
  },
  {
    name: "Left PA Wing",
    kind: "pa-wing",
    position: vec3(-16.4, 4.4, -1.2),
    size: vec3(2.4, 8.8, 3.2),
  },
  {
    name: "Right PA Wing",
    kind: "pa-wing",
    position: vec3(16.4, 4.4, -1.2),
    size: vec3(2.4, 8.8, 3.2),
  },
  {
    name: "Front Barrier",
    kind: "ground-element",
    position: vec3(0, 0.55, -11.4),
    size: vec3(22.0, 1.1, 0.18),
  },
  {
    name: "Left Stair",
    kind: "ground-element",
    position: vec3(-10.4, 0.7, -8.6),
    size: vec3(2.4, 1.4, 2.2),
  },
  {
    name: "Right Stair",
    kind: "ground-element",
    position: vec3(10.4, 0.7, -8.6),
    size: vec3(2.4, 1.4, 2.2),
  },
];

function createStageObject(spec: StageSpec): StageObject {
  return {
    id: createId("stg"),
    name: spec.name,
    kind: spec.kind,
    position: spec.position,
    rotation: spec.rotation ?? vec3(0, 0, 0),
    scale: { ...UNIT_SCALE },
    size: spec.size,
    visible: true,
  };
}

export function createEdmMainstage(): Stage {
  return {
    id: createId("stage"),
    name: "EDM Mainstage",
    templateId: EDM_MAINSTAGE_TEMPLATE_ID,
    objects: STAGE_SPECS.map(createStageObject),
  };
}
