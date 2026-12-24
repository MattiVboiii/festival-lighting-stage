"use client";

import { useEffect, useState } from "react";
import { TransformControls } from "@react-three/drei";
import { radiansToDegrees, roundTo } from "@/core/math";
import {
  setFixtureTransform,
  setStageObjectTransform,
} from "@/core/project/mutations";
import { getSceneObject } from "@/renderer/objectRegistry";
import { useEditorStore } from "@/state/editorStore";
import { useProjectStore } from "@/state/projectStore";
import { useSelectionStore } from "@/state/selectionStore";
import { useViewportStore } from "@/state/viewportStore";
import type { Object3D } from "three";

function readTransform(object: Object3D) {
  return {
    position: {
      x: roundTo(object.position.x, 3),
      y: roundTo(object.position.y, 3),
      z: roundTo(object.position.z, 3),
    },
    rotation: {
      x: roundTo(radiansToDegrees(object.rotation.x), 2),
      y: roundTo(radiansToDegrees(object.rotation.y), 2),
      z: roundTo(radiansToDegrees(object.rotation.z), 2),
    },
    scale: {
      x: roundTo(object.scale.x, 3),
      y: roundTo(object.scale.y, 3),
      z: roundTo(object.scale.z, 3),
    },
  };
}

export function TransformGizmo() {
  const kind = useSelectionStore((state) => state.kind);
  const ids = useSelectionStore((state) => state.ids);
  const primaryId = useSelectionStore((state) => state.primaryId);
  const mode = useEditorStore((state) => state.transformMode);
  const snapEnabled = useEditorStore((state) => state.snapEnabled);
  const apply = useProjectStore((state) => state.apply);
  const beginGesture = useProjectStore((state) => state.beginGesture);
  const setOrbitEnabled = useViewportStore((state) => state.setOrbitEnabled);
  const [object, setObject] = useState<Object3D | null>(null);

  const targetId =
    kind === "fixture" && ids.length === 1
      ? ids[0]
      : kind === "stage-object"
        ? primaryId
        : null;

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setObject(targetId ? (getSceneObject(targetId) ?? null) : null);
    });

    return () => cancelAnimationFrame(frame);
  }, [targetId]);

  if (!object || !targetId) {
    return null;
  }

  return (
    <TransformControls
      object={object}
      mode={mode}
      size={0.85}
      translationSnap={snapEnabled ? 0.25 : null}
      rotationSnap={snapEnabled ? Math.PI / 12 : null}
      onMouseDown={() => {
        beginGesture();
        setOrbitEnabled(false);
      }}
      onMouseUp={() => {
        setOrbitEnabled(true);
      }}
      onObjectChange={() => {
        const transform = readTransform(object);
        apply(
          (project) => {
            if (kind === "fixture") {
              return setFixtureTransform(
                project,
                targetId,
                transform.position,
                transform.rotation,
              );
            }

            if (kind === "stage-object") {
              return setStageObjectTransform(
                project,
                targetId,
                transform.position,
                transform.rotation,
                transform.scale,
              );
            }

            return project;
          },
          { recordHistory: false },
        );
      }}
    />
  );
}
