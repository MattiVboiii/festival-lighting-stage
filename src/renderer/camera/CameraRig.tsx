"use client";

import { getStageTemplate } from "@/stage/templates";
import { useProjectStore } from "@/state/projectStore";
import { useViewportStore, type CameraPreset } from "@/state/viewportStore";
import { OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

function applyPreset(
  preset: CameraPreset,
  camera: THREE.PerspectiveCamera,
  controls: OrbitControlsImpl,
  templateId: string,
): void {
  const cameraRig = getStageTemplate(templateId).camera;
  const target = preset === "top" ? cameraRig.topTarget : cameraRig.target;

  switch (preset) {
    case "front":
      camera.position.set(
        cameraRig.front.x,
        cameraRig.front.y,
        cameraRig.front.z,
      );
      break;
    case "side":
      camera.position.set(cameraRig.side.x, cameraRig.side.y, cameraRig.side.z);
      break;
    case "top":
      camera.position.set(cameraRig.top.x, cameraRig.top.y, cameraRig.top.z);
      break;
    case "fit":
    case "perspective":
      camera.position.set(
        cameraRig.position.x,
        cameraRig.position.y,
        cameraRig.position.z,
      );
      break;
  }

  controls.target.set(target.x, target.y, target.z);
  camera.lookAt(target.x, target.y, target.z);
  controls.update();
}

export function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const camera = useThree((state) => state.camera);
  const command = useViewportStore((state) => state.cameraCommand);
  const orbitEnabled = useViewportStore((state) => state.orbitEnabled);
  const templateId = useProjectStore(
    (state) => state.project?.stage.templateId ?? "edm-mainstage",
  );
  const cameraRig = getStageTemplate(templateId).camera;

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || !(camera instanceof THREE.PerspectiveCamera)) {
      return;
    }
    applyPreset("perspective", camera, controls, templateId);
  }, [camera, templateId]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!command || !controls || !(camera instanceof THREE.PerspectiveCamera)) {
      return;
    }
    applyPreset(command.preset, camera, controls, templateId);
  }, [camera, command, templateId]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={orbitEnabled}
      enableDamping
      dampingFactor={0.08}
      minDistance={4}
      maxDistance={cameraRig.maxDistance}
      maxPolarAngle={Math.PI * 0.495}
      target={[cameraRig.target.x, cameraRig.target.y, cameraRig.target.z]}
    />
  );
}
