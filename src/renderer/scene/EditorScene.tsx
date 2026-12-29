"use client";

import { CameraRig } from "@/renderer/camera/CameraRig";
import { FixtureLayer } from "@/renderer/fixtures/FixtureLayer";
import { SceneEffects } from "@/renderer/scene/SceneEffects";
import { StageAtmosphere } from "@/renderer/scene/StageAtmosphere";
import { SceneLighting } from "@/renderer/scene/SceneLighting";
import { SKIP_SCENE_DEPTH } from "@/renderer/scene/sceneDepth";
import { TransformGizmo } from "@/renderer/selection/TransformGizmo";
import { FestivalStage } from "@/renderer/stage/FestivalStage";
import { ReflectiveStageDeck } from "@/renderer/stage/ReflectiveStageDeck";
import { getStageTemplate } from "@/stage/templates";
import { useProjectStore } from "@/state/projectStore";
import { useViewportStore } from "@/state/viewportStore";
import { GizmoHelper, GizmoViewport, Grid } from "@react-three/drei";
import { Suspense } from "react";

export function EditorScene() {
  const showGrid = useViewportStore((state) => state.showGrid);
  const showAxes = useViewportStore((state) => state.showAxes);
  const templateId = useProjectStore(
    (state) => state.project?.stage.templateId ?? "edm-mainstage",
  );
  const template = getStageTemplate(templateId);
  const environment = template.environment;

  return (
    <>
      <color attach="background" args={[environment.background]} />
      <StageAtmosphere indoor={environment.indoor} />
      <Suspense fallback={null}>
        <SceneLighting
          indoor={environment.indoor}
          ceilingY={environment.ceilingY}
          shadowSpan={environment.shadowSpan}
        />
      </Suspense>

      {showGrid ? (
        <group userData={{ [SKIP_SCENE_DEPTH]: true }}>
          <Grid
            position={[0, environment.indoor ? 0.11 : 0.02, 0]}
            args={[environment.groundSize, environment.groundSize]}
            cellSize={1}
            cellThickness={0.6}
            cellColor="#2a3038"
            sectionSize={5}
            sectionThickness={1.1}
            sectionColor="#4b5563"
            fadeDistance={
              environment.indoor ? Math.max(90, environment.groundSize * 0.55) : 70
            }
            fadeStrength={1.2}
            infiniteGrid
          />
        </group>
      ) : null}

      {environment.indoor ? null : (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, -0.01, 0]}
          receiveShadow
        >
          <planeGeometry
            args={[environment.groundSize, environment.groundSize]}
          />
          <meshStandardMaterial
            color="#0a0c10"
            roughness={0.62}
            metalness={0.14}
            polygonOffset
            polygonOffsetFactor={1}
            polygonOffsetUnits={1}
          />
        </mesh>
      )}

      <FestivalStage />
      <ReflectiveStageDeck
        indoor={environment.indoor}
        size={environment.groundSize}
      />
      <FixtureLayer />
      <TransformGizmo />
      <CameraRig />
      <SceneEffects />

      {showAxes ? (
        <GizmoHelper
          alignment="bottom-right"
          margin={[72, 72]}
          renderPriority={2}
        >
          <GizmoViewport
            axisColors={["#ef4444", "#22c55e", "#3b82f6"]}
            labelColor="white"
          />
        </GizmoHelper>
      ) : null}
    </>
  );
}
