"use client";

import { CameraRig } from "@/renderer/camera/CameraRig";
import { FixtureLayer } from "@/renderer/fixtures/FixtureLayer";
import { StageHaze } from "@/renderer/scene/StageHaze";
import { TransformGizmo } from "@/renderer/selection/TransformGizmo";
import { FestivalStage } from "@/renderer/stage/FestivalStage";
import { getStageTemplate } from "@/stage/templates";
import { useProjectStore } from "@/state/projectStore";
import { useViewportStore } from "@/state/viewportStore";
import { GizmoHelper, GizmoViewport, Grid } from "@react-three/drei";

export function EditorScene() {
  const showGrid = useViewportStore((state) => state.showGrid);
  const showAxes = useViewportStore((state) => state.showAxes);
  const showHaze = useViewportStore((state) => state.showHaze);
  const templateId = useProjectStore(
    (state) => state.project?.stage.templateId ?? "edm-mainstage",
  );
  const template = getStageTemplate(templateId);
  const environment = template.environment;

  return (
    <>
      <color attach="background" args={[environment.background]} />
      {showHaze ? (
        <fogExp2
          attach="fog"
          args={[environment.fogColor, environment.fogDensity]}
        />
      ) : (
        <fog
          attach="fog"
          args={[
            environment.background,
            environment.indoor ? 48 : 55,
            environment.indoor ? 110 : 120,
          ]}
        />
      )}
      {environment.indoor ? (
        <>
          <hemisphereLight args={["#8a7b6c", "#1a1410", 0.42]} />
          <ambientLight intensity={0.16} />
          <directionalLight
            position={[6, 18, -8]}
            intensity={0.32}
            color="#d8c4aa"
          />
          <pointLight
            position={[-18, 8.6, -12]}
            intensity={14}
            distance={24}
            color="#ffb15a"
          />
          <pointLight
            position={[18, 8.6, 10]}
            intensity={14}
            distance={24}
            color="#ffb15a"
          />
          <pointLight
            position={[0, 13.5, 4]}
            intensity={10}
            distance={28}
            color="#c9d4e4"
          />
        </>
      ) : (
        <>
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
        </>
      )}

      {showGrid ? (
        <Grid
          position={[0, environment.indoor ? 0.085 : 0, 0]}
          args={[environment.groundSize, environment.groundSize]}
          cellSize={1}
          cellThickness={0.6}
          cellColor="#2a3038"
          sectionSize={5}
          sectionThickness={1.1}
          sectionColor="#4b5563"
          fadeDistance={environment.indoor ? 90 : 70}
          fadeStrength={1.2}
          infiniteGrid
        />
      ) : null}

      {environment.indoor ? null : (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, -0.01, 0]}
          receiveShadow={false}
        >
          <planeGeometry
            args={[environment.groundSize, environment.groundSize]}
          />
          <meshStandardMaterial
            color="#0a0c10"
            roughness={0.88}
            metalness={0.08}
          />
        </mesh>
      )}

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
