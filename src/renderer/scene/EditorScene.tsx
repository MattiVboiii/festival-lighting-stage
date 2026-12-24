"use client";

import { GizmoHelper, GizmoViewport, Grid } from "@react-three/drei";
import { CameraRig } from "@/renderer/camera/CameraRig";
import { FixtureLayer } from "@/renderer/fixtures/FixtureLayer";
import { TransformGizmo } from "@/renderer/selection/TransformGizmo";
import { FestivalStage } from "@/renderer/stage/FestivalStage";
import { useViewportStore } from "@/state/viewportStore";

export function EditorScene() {
  const showGrid = useViewportStore((state) => state.showGrid);
  const showAxes = useViewportStore((state) => state.showAxes);

  return (
    <>
      <color attach="background" args={["#07080b"]} />
      <fog attach="fog" args={["#07080b", 55, 120]} />
      <hemisphereLight args={["#9eb0c8", "#1a140e", 0.45]} />
      <ambientLight intensity={0.18} />
      <directionalLight
        position={[12, 24, -18]}
        intensity={1.15}
        color="#f2efe6"
      />
      <directionalLight position={[-16, 10, 8]} intensity={0.35} color="#6f8fb8" />
      <spotLight
        position={[0, 18, -8]}
        angle={0.55}
        penumbra={0.6}
        intensity={18}
        color="#d7e6ff"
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

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow={false}>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color="#0c0e12" roughness={0.95} metalness={0.05} />
      </mesh>

      <FestivalStage />
      <FixtureLayer />
      <TransformGizmo />
      <CameraRig />

      {showAxes ? (
        <GizmoHelper alignment="bottom-right" margin={[72, 72]}>
          <GizmoViewport axisColors={["#ef4444", "#22c55e", "#3b82f6"]} labelColor="white" />
        </GizmoHelper>
      ) : null}
    </>
  );
}
