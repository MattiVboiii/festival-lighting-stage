"use client";

import {
  captureSceneDepth,
  createSceneDepthTarget,
} from "@/renderer/scene/sceneDepth";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

export function SceneEffects() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);

  const composer = useMemo(() => {
    const next = new EffectComposer(gl);
    next.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.round(size.width * 0.55)),
        Math.max(1, Math.round(size.height * 0.55)),
      ),
      0.28,
      0.42,
      0.88,
    );
    bloom.threshold = 0.92;
    next.addPass(bloom);
    next.addPass(new OutputPass());
    return next;
  }, [camera, gl, scene, size.height, size.width]);

  const depthTarget = useMemo(() => createSceneDepthTarget(), []);
  const depthMaterial = useMemo(
    () =>
      new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        blending: THREE.NoBlending,
        side: THREE.DoubleSide,
      }),
    [],
  );

  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio());
    composer.setSize(size.width, size.height);
    return () => {
      composer.dispose();
    };
  }, [composer, gl, size.height, size.width]);

  useEffect(() => {
    return () => {
      depthTarget.dispose();
      depthMaterial.dispose();
    };
  }, [depthMaterial, depthTarget]);

  useFrame(() => {
    captureSceneDepth(gl, scene, camera, depthTarget, depthMaterial);
    composer.render();
  }, 1);

  return null;
}
