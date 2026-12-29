"use client";

import { EditorScene } from "@/renderer/scene/EditorScene";
import { configureViewportShadows } from "@/renderer/scene/SceneLighting";
import { useSelectionStore } from "@/state/selectionStore";
import { AUDIENCE_CAMERA_POSITION } from "@/state/viewportStore";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";

export function ViewportCanvas() {
  const clear = useSelectionStore((state) => state.clear);

  return (
    <Canvas
      className="h-full w-full"
      dpr={1}
      shadows="percentage"
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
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
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.08;
        configureViewportShadows(gl);
      }}
      onPointerMissed={() => {
        clear();
      }}
    >
      <EditorScene />
    </Canvas>
  );
}
