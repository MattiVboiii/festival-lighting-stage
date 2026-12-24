"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { rgbToHex } from "@/renderer/coords";
import type { FixtureState, FixtureType } from "@/lighting/types";
import { getLiveFixtureState } from "@/state/playbackStore";

interface BeamConeProps {
  type: FixtureType;
  fixtureId: string;
  fallbackState: FixtureState;
  beamAngle: number;
}

function beamLength(type: FixtureType): number {
  switch (type) {
    case "moving-head-beam":
      return 11;
    case "moving-head-spot":
      return 8;
    case "moving-head-wash":
      return 6.5;
    case "led-bar":
      return 3.2;
    case "blinder":
      return 2.4;
    case "strobe":
      return 2.8;
  }
}

export function BeamCone({ type, fixtureId, fallbackState, beamAngle }: BeamConeProps) {
  const length = beamLength(type);
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.MeshBasicMaterial>(null);
  const radius = Math.tan((beamAngle * Math.PI) / 360) * length * (0.45 + fallbackState.zoom);

  const geometry = useMemo(() => {
    const cone = new THREE.ConeGeometry(radius, length, type === "moving-head-beam" ? 12 : 16, 1, true);
    cone.translate(0, -length / 2, 0);
    cone.rotateX(Math.PI);
    return cone;
  }, [length, radius, type]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame(() => {
    const state = getLiveFixtureState(fixtureId) ?? fallbackState;
    const mesh = meshRef.current;
    const material = materialRef.current;
    if (!mesh || !material) {
      return;
    }
    mesh.visible = state.dimmer > 0.02;
    material.color.set(rgbToHex(state.color.r, state.color.g, state.color.b));
    material.opacity = Math.max(0.03, state.dimmer * (type === "moving-head-beam" ? 0.18 : 0.1));
  });

  return (
    <mesh ref={meshRef} geometry={geometry} raycast={() => undefined} visible={fallbackState.dimmer > 0.02}>
      <meshBasicMaterial
        ref={materialRef}
        color={rgbToHex(fallbackState.color.r, fallbackState.color.g, fallbackState.color.b)}
        transparent
        opacity={Math.max(0.03, fallbackState.dimmer * (type === "moving-head-beam" ? 0.18 : 0.1))}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}
