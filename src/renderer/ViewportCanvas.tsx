"use client";

import { Canvas } from "@react-three/fiber";
import { AUDIENCE_CAMERA_POSITION } from "@/state/viewportStore";
import { useSelectionStore } from "@/state/selectionStore";
import { EditorScene } from "@/renderer/scene/EditorScene";

export function ViewportCanvas() {
  const clear = useSelectionStore((state) => state.clear);

  return (
    <Canvas
      className="h-full w-full"
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      camera={{
        position: [
          AUDIENCE_CAMERA_POSITION.x,
          AUDIENCE_CAMERA_POSITION.y,
          AUDIENCE_CAMERA_POSITION.z,
        ],
        fov: 46,
        near: 0.1,
        far: 400,
      }}
      onPointerMissed={() => {
        clear();
      }}
    >
      <EditorScene />
    </Canvas>
  );
}
