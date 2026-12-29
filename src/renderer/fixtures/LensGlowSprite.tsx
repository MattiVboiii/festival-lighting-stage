"use client";

import type { FixtureState } from "@/lighting/types";
import { GLSL_ROLLOFF } from "@/renderer/shaders/glslChunks";
import { getLiveFixtureState } from "@/state/playbackStore";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

interface LensGlowSpriteProps {
  fixtureId: string;
  fallbackState: FixtureState;
  radius: number;
  /** Local Z offset from parent (along beam axis). */
  forward?: number;
  strength?: number;
}

const LENS_GLOW_VERTEX = `
varying vec2 vDisk;

void main() {
  vDisk = position.xy;
  vec4 mvPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec3 right = vec3(modelViewMatrix[0][0], modelViewMatrix[1][0], modelViewMatrix[2][0]);
  vec3 up = vec3(modelViewMatrix[0][1], modelViewMatrix[1][1], modelViewMatrix[2][1]);
  mvPosition.xyz += right * position.x + up * position.y;
  gl_Position = projectionMatrix * mvPosition;
}
`;

const LENS_GLOW_FRAGMENT = `
${GLSL_ROLLOFF}
uniform vec3 uColor;
uniform float uStrength;

varying vec2 vDisk;

void main() {
  float r2 = dot(vDisk, vDisk);
  if (r2 > 1.0) {
    discard;
  }
  float core = exp(-r2 * 7.5);
  float halo = exp(-r2 * 1.8);
  float edge = 1.0 - smoothstep(0.72, 1.0, sqrt(r2));
  vec3 light = uColor * (core * 1.35 + halo * 0.55) * edge * uStrength;
  light = softRolloff(light, 2.8);
  float alpha = clamp(dot(light, vec3(0.299, 0.587, 0.114)) * 1.4, 0.0, 0.92);
  if (alpha < 0.004) {
    discard;
  }
  gl_FragColor = vec4(light, alpha);
}
`;

const scratchColor = new THREE.Color();

export function LensGlowSprite({
  fixtureId,
  fallbackState,
  radius,
  forward = 0,
  strength = 1,
}: LensGlowSpriteProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const geometry = useMemo(
    () => new THREE.PlaneGeometry(radius * 2.6, radius * 2.6, 1, 1),
    [radius],
  );

  const uniforms = useMemo(
    () => ({
      uColor: {
        value: new THREE.Color(
          fallbackState.color.r,
          fallbackState.color.g,
          fallbackState.color.b,
        ),
      },
      uStrength: { value: 0 },
    }),
    [
      fallbackState.color.b,
      fallbackState.color.g,
      fallbackState.color.r,
    ],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame(() => {
    const state = getLiveFixtureState(fixtureId) ?? fallbackState;
    const material = materialRef.current;
    if (!material) {
      return;
    }
    scratchColor.setRGB(state.color.r, state.color.g, state.color.b);
    material.uniforms.uColor.value.copy(scratchColor);
    material.uniforms.uStrength.value =
      state.dimmer * (0.42 + strength * 1.05) * (0.3 + state.dimmer * 0.85);
  });

  return (
    <mesh
      position={[0, 0, forward]}
      geometry={geometry}
      raycast={() => undefined}
      renderOrder={4}
    >
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={LENS_GLOW_VERTEX}
        fragmentShader={LENS_GLOW_FRAGMENT}
        transparent
        depthWrite={false}
        depthTest
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  );
}