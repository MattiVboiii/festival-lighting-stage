"use client";

import { useProjectStore } from "@/state/projectStore";
import { useSelectionStore } from "@/state/selectionStore";
import { StageObjectMesh } from "@/renderer/stage/StageObjectMesh";
import type { StageObject } from "@/stage/types";

const EMPTY_OBJECTS: StageObject[] = [];

export function FestivalStage() {
  const objects = useProjectStore((state) => state.project?.stage.objects ?? EMPTY_OBJECTS);
  const selectedKind = useSelectionStore((state) => state.kind);
  const selectedId = useSelectionStore((state) => state.primaryId);
  const selectStageObject = useSelectionStore((state) => state.selectStageObject);

  return (
    <group>
      {objects.map((object) => (
        <StageObjectMesh
          key={object.id}
          object={object}
          selected={selectedKind === "stage-object" && selectedId === object.id}
          onSelect={selectStageObject}
        />
      ))}
    </group>
  );
}
