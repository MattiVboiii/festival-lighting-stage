"use client";

import type { FixtureState, FixtureType } from "@/lighting/types";
import { getLiveFixtureState } from "@/state/playbackStore";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

interface BeamConeProps {
  type: FixtureType;
  fixtureId: string;
  fallbackState: FixtureState;
  beamAngle: number;
}

const BEAM_VERTEX = `
varying vec3 vLocalPosition;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vLocalPosition = position;
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = cameraPosition - worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const BEAM_FRAGMENT = `
uniform vec3 uColor;
uniform float uIntensity;
uniform float uLength;
uniform float uSoftness;
uniform float uCore;

varying vec3 vLocalPosition;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  float along = clamp(vLocalPosition.y / max(uLength, 0.001), 0.0, 1.0);
  float facing = abs(dot(normalize(vWorldNormal), normalize(vViewDir)));
  float body = pow(facing, mix(0.35, 0.85, uSoftness));
  float core = pow(facing, uCore);
  float rim = pow(1.0 - facing, 1.8);
  float fade = pow(1.0 - along, mix(0.45, 1.05, uSoftness));
  float alpha = (body * 0.38 + core * 0.48 + rim * 0.28) * fade * uIntensity;
  if (alpha < 0.008) {
    discard;
  }
  vec3 color = uColor * (0.82 + core * 0.95 + body * 0.3);
  gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.92));
}
`;

function beamLength(type: FixtureType): number {
  switch (type) {
    case "moving-head-beam":
      return 13;
    case "moving-head-spot":
      return 9.2;
    case "moving-head-wash":
      return 7.4;
    case "led-bar":
      return 3.6;
    case "blinder":
      return 2.8;
    case "strobe":
      return 3.1;
  }
}

function beamSoftness(type: FixtureType): number {
  switch (type) {
    case "moving-head-beam":
      return 0.12;
    case "moving-head-spot":
      return 0.52;
    case "moving-head-wash":
      return 0.88;
    case "led-bar":
      return 0.7;
    case "blinder":
      return 0.88;
    case "strobe":
      return 0.55;
  }
}

function beamCore(type: FixtureType): number {
  return type === "moving-head-beam"
    ? 2.4
    : type === "moving-head-spot"
      ? 1.7
      : 1.15;
}

export function BeamCone({
  type,
  fixtureId,
  fallbackState,
  beamAngle,
}: BeamConeProps) {
  const length = beamLength(type);
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const radius =
    Math.tan((beamAngle * Math.PI) / 360) *
    length *
    (0.85 + fallbackState.zoom);

  const geometry = useMemo(() => {
    const cone = new THREE.ConeGeometry(
      radius,
      length,
      type === "moving-head-beam" ? 20 : 24,
      6,
      true,
    );
    cone.translate(0, -length / 2, 0);
    cone.rotateX(Math.PI);
    return cone;
  }, [length, radius, type]);

  const uniforms = useMemo(
    () => ({
      uColor: {
        value: new THREE.Color(
          fallbackState.color.r,
          fallbackState.color.g,
          fallbackState.color.b,
        ),
      },
      uIntensity: { value: Math.max(0.08, fallbackState.dimmer) },
      uLength: { value: length },
      uSoftness: { value: beamSoftness(type) },
      uCore: { value: beamCore(type) },
    }),
    [
      fallbackState.color.b,
      fallbackState.color.g,
      fallbackState.color.r,
      fallbackState.dimmer,
      length,
      type,
    ],
  );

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
    const zoomScale = 0.62 + state.zoom * 0.95;
    mesh.scale.set(zoomScale, 1, zoomScale);
    material.uniforms.uColor.value.setRGB(
      state.color.r,
      state.color.g,
      state.color.b,
    );
    material.uniforms.uIntensity.value = Math.max(
      0.08,
      state.dimmer *
        (type === "moving-head-beam"
          ? 1.05
          : type === "moving-head-wash"
            ? 0.62
            : 0.82),
    );
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      raycast={() => undefined}
      visible={fallbackState.dimmer > 0.02}
    >
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={BEAM_VERTEX}
        fragmentShader={BEAM_FRAGMENT}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}
