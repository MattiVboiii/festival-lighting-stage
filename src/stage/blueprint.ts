import { createId } from "@/core/ids";
import { UNIT_SCALE, vec3 } from "@/core/math";
import type { StageObject, StageObjectKind } from "@/stage/types";

export interface StageBlueprint {
  name: string;
  kind: StageObjectKind;
  position: ReturnType<typeof vec3>;
  size: ReturnType<typeof vec3>;
  rotation?: ReturnType<typeof vec3>;
}

export function createStageObject(spec: StageBlueprint): StageObject {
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

export function blueprint(
  name: string,
  kind: StageObjectKind,
  position: ReturnType<typeof vec3>,
  size: ReturnType<typeof vec3>,
  rotation?: ReturnType<typeof vec3>,
): StageBlueprint {
  return rotation
    ? { name, kind, position, size, rotation }
    : { name, kind, position, size };
}
