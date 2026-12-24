"use client";

import { useEffect, useRef } from "react";
import { OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  AUDIENCE_CAMERA_POSITION,
  AUDIENCE_CAMERA_TARGET,
  useViewportStore,
  type CameraPreset,
} from "@/state/viewportStore";

function applyPreset(
  preset: CameraPreset,
  camera: THREE.PerspectiveCamera,
  controls: OrbitControlsImpl,
): void {
  const target = AUDIENCE_CAMERA_TARGET;

  switch (preset) {
    case "front":
      camera.position.set(0, 9, -40);
      break;
    case "side":
      camera.position.set(42, 12, 0);
      break;
    case "top":
      camera.position.set(0, 48, 0.01);
      break;
    case "fit":
    case "perspective":
      camera.position.set(
        AUDIENCE_CAMERA_POSITION.x,
        AUDIENCE_CAMERA_POSITION.y,
        AUDIENCE_CAMERA_POSITION.z,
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

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || !(camera instanceof THREE.PerspectiveCamera)) {
      return;
    }
    applyPreset("perspective", camera, controls);
  }, [camera]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!command || !controls || !(camera instanceof THREE.PerspectiveCamera)) {
      return;
    }
    applyPreset(command.preset, camera, controls);
  }, [camera, command]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={orbitEnabled}
      enableDamping
      dampingFactor={0.08}
      minDistance={4}
      maxDistance={90}
      maxPolarAngle={Math.PI * 0.495}
      target={[AUDIENCE_CAMERA_TARGET.x, AUDIENCE_CAMERA_TARGET.y, AUDIENCE_CAMERA_TARGET.z]}
    />
  );
}
