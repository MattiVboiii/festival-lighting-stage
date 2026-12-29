"use client";

import { useProjectStore } from "@/state/projectStore";
import { Environment, Lightformer } from "@react-three/drei";
import { useEffect } from "react";
import type { WebGLRenderer } from "three";

interface SceneLightingProps {
  indoor: boolean;
  ceilingY?: number;
  shadowSpan?: number;
}

let shadowRenderer: WebGLRenderer | null = null;

export function configureViewportShadows(gl: WebGLRenderer) {
  shadowRenderer = gl;
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = true;
}

function refreshShadows() {
  if (shadowRenderer) {
    shadowRenderer.shadowMap.needsUpdate = true;
  }
}

function CachedShadows() {
  const stageObjects = useProjectStore((state) => state.project?.stage.objects);

  useEffect(() => {
    refreshShadows();
  }, [stageObjects]);

  useEffect(() => {
    return () => {
      if (shadowRenderer) {
        shadowRenderer.shadowMap.autoUpdate = true;
        shadowRenderer = null;
      }
    };
  }, []);

  return null;
}

export function SceneLighting({
  indoor,
  ceilingY = 15.8,
  shadowSpan = 40,
}: SceneLightingProps) {
  if (indoor) {
    const lightY = Math.max(22, ceilingY + 3.4);
    const span = Math.max(40, shadowSpan);
    return (
      <>
        <CachedShadows />
        <Environment
          resolution={128}
          background={false}
          environmentIntensity={0.38}
        >
          <Lightformer
            form="rect"
            intensity={2.4}
            color="#d7c4aa"
            position={[0, Math.max(14, ceilingY - 2), 0]}
            scale={[18, 28]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#8fb4d8"
            position={[-20, 8, 0]}
            scale={[8, 18]}
            target={[0, 4, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#8fb4d8"
            position={[20, 8, 0]}
            scale={[8, 18]}
            target={[0, 4, 0]}
          />
          <Lightformer
            form="circle"
            intensity={3.2}
            color="#7ad7ff"
            position={[0, 6, 22]}
            scale={8}
            target={[0, 3, 10]}
          />
        </Environment>
        <hemisphereLight args={["#5a6270", "#080604", 0.14]} />
        <ambientLight intensity={0.035} />
        <directionalLight
          castShadow
          position={[8, lightY, -10]}
          intensity={0.32}
          color="#e6d3b8"
          shadow-mapSize={[1024, 1024]}
          shadow-camera-near={2}
          shadow-camera-far={Math.max(70, ceilingY + 52)}
          shadow-camera-left={-span}
          shadow-camera-right={span}
          shadow-camera-top={span}
          shadow-camera-bottom={-span}
          shadow-bias={-0.00025}
        />
      </>
    );
  }

  return (
    <>
      <CachedShadows />
      <Environment
        resolution={128}
        background={false}
        environmentIntensity={0.32}
      >
        <Lightformer
          form="rect"
          intensity={2.8}
          color="#dbe4f0"
          position={[0, 18, -8]}
          scale={[24, 16]}
          target={[0, 4, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          color="#6f8fb8"
          position={[-18, 8, 6]}
          scale={[10, 12]}
          target={[0, 4, 0]}
        />
      </Environment>
      <hemisphereLight args={["#5a6a80", "#080604", 0.12]} />
      <ambientLight intensity={0.03} />
      <directionalLight
        castShadow
        position={[12, 24, -18]}
        intensity={0.85}
        color="#ebe4d6"
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={2}
        shadow-camera-far={80}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-bias={-0.0002}
      />
      <directionalLight
        position={[-16, 10, 8]}
        intensity={0.18}
        color="#6f8fb8"
      />
    </>
  );
}
