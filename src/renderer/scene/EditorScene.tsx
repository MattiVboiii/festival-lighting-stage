"use client";

import { CameraRig } from "@/renderer/camera/CameraRig";
import { FixtureLayer } from "@/renderer/fixtures/FixtureLayer";
import { StageHaze } from "@/renderer/scene/StageHaze";
import { TransformGizmo } from "@/renderer/selection/TransformGizmo";
import { FestivalStage } from "@/renderer/stage/FestivalStage";
import { useViewportStore } from "@/state/viewportStore";
import { GizmoHelper, GizmoViewport, Grid } from "@react-three/drei";

export function EditorScene() {
  const showGrid = useViewportStore((state) => state.showGrid);
  const showAxes = useViewportStore((state) => state.showAxes);
  const showHaze = useViewportStore((state) => state.showHaze);

  return (
    <>
      <color attach="background" args={["#07090e"]} />
      {showHaze ? (
        <fogExp2 attach="fog" args={["#121820", 0.016]} />
      ) : (
        <fog attach="fog" args={["#07090e", 55, 120]} />
      )}
      <hemisphereLight args={["#8ea3bd", "#16110c", 0.34]} />
      <ambientLight intensity={0.12} />
      <directionalLight
        position={[12, 24, -18]}
        intensity={0.72}
        color="#ebe4d6"
      />
      <directionalLight
        position={[-16, 10, 8]}
        intensity={0.22}
        color="#6f8fb8"
      />

      {showGrid ? (
        <Grid
          position={[0, 0, 0]}
          args={[80, 80]}
          cellSize={1}
          cellThickness={0.6}
          cellColor="#2a3038"
          sectionSize={5}
          sectionThickness={1.1}
          sectionColor="#4b5563"
          fadeDistance={70}
          fadeStrength={1.2}
          infiniteGrid
        />
      ) : null}

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.01, 0]}
        receiveShadow={false}
      >
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial
          color="#0a0c10"
          roughness={0.88}
          metalness={0.08}
        />
      </mesh>

      <FestivalStage />
      <FixtureLayer />
      <StageHaze />
      <TransformGizmo />
      <CameraRig />

      {showAxes ? (
        <GizmoHelper alignment="bottom-right" margin={[72, 72]}>
          <GizmoViewport
            axisColors={["#ef4444", "#22c55e", "#3b82f6"]}
            labelColor="white"
          />
        </GizmoHelper>
      ) : null}
    </>
  );
}
