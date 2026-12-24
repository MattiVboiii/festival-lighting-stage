"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { rgbToHex } from "@/renderer/coords";
import type { FixtureState, FixtureType } from "@/lighting/types";

interface BeamConeProps {
  type: FixtureType;
  state: FixtureState;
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

export function BeamCone({ type, state, beamAngle }: BeamConeProps) {
  const length = beamLength(type);
  const radius = Math.tan((beamAngle * Math.PI) / 360) * length * (0.45 + state.zoom);
  const color = rgbToHex(state.color.r, state.color.g, state.color.b);
  const opacity = Math.max(0.03, state.dimmer * (type === "moving-head-beam" ? 0.18 : 0.1));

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

  if (state.dimmer <= 0.02) {
    return null;
  }

  return (
    <mesh geometry={geometry} raycast={() => undefined}>
      <meshBasicMaterial
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}
