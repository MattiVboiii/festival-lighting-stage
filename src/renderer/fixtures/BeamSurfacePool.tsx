"use client";

import { SKIP_SCENE_DEPTH } from "@/renderer/scene/sceneDepth";
import { useEffect, useMemo, type Ref } from "react";
import * as THREE from "three";

const POOL_VERTEX = `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const POOL_FRAGMENT = `
uniform vec3 uColor;
uniform float uIntensity;
uniform float uStretch;

varying vec2 vUv;

void main() {
  vec2 centered = vUv * 2.0 - 1.0;
  centered.x /= max(uStretch, 1.0);
  float radius = length(centered);
  float core = exp(-radius * radius * 8.2);
  float halo = exp(-radius * radius * 1.35);
  float spill = exp(-radius * radius * 0.42) * 0.35;
  float edge = 1.0 - smoothstep(0.58, 1.0, radius);
  float alpha = (core * 1.22 + halo * 0.88 + spill) * edge * uIntensity;
  if (alpha < 0.01) {
    discard;
  }
  gl_FragColor = vec4(uColor * (0.82 + core * 1.42 + halo * 0.52), clamp(alpha, 0.0, 0.96));
}
`;

const poolPosition = new THREE.Vector3();
const poolTangent = new THREE.Vector3();
const poolBitangent = new THREE.Vector3();
const poolQuaternion = new THREE.Quaternion();
const poolScale = new THREE.Vector3();
const poolWorld = new THREE.Matrix4();
const poolParentInverse = new THREE.Matrix4();
const worldUp = new THREE.Vector3(0, 1, 0);
const worldRight = new THREE.Vector3(1, 0, 0);

interface BeamSurfacePoolProps {
  poolRef: Ref<THREE.Mesh | null>;
}

export function BeamSurfacePool({ poolRef }: BeamSurfacePoolProps) {
  const geometry = useMemo(() => new THREE.CircleGeometry(1, 40), []);
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(1, 1, 1) },
      uIntensity: { value: 0 },
      uStretch: { value: 1 },
    }),
    [],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <mesh
      ref={poolRef}
      geometry={geometry}
      raycast={() => undefined}
      visible={false}
      renderOrder={2}
      userData={{ [SKIP_SCENE_DEPTH]: true }}
    >
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={POOL_VERTEX}
        fragmentShader={POOL_FRAGMENT}
        transparent
        depthWrite={false}
        depthTest
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
        toneMapped={false}
        polygonOffset
        polygonOffsetFactor={-2}
        polygonOffsetUnits={-2}
      />
    </mesh>
  );
}

export function updateBeamSurfacePool(
  pool: THREE.Mesh | null,
  color: THREE.Color,
  intensity: number,
  stretch: number,
): void {
  if (!pool) {
    return;
  }
  const material = pool.material as THREE.ShaderMaterial;
  material.uniforms.uColor.value.copy(color);
  material.uniforms.uIntensity.value = intensity;
  material.uniforms.uStretch.value = stretch;
}

export function placeBeamSurfacePool(
  pool: THREE.Mesh,
  point: THREE.Vector3,
  normal: THREE.Vector3,
  direction: THREE.Vector3,
  radius: number,
): number {
  if (!pool.parent) {
    pool.visible = false;
    return 1;
  }

  poolTangent.copy(direction).addScaledVector(normal, -direction.dot(normal));
  if (poolTangent.lengthSq() < 1e-6) {
    poolTangent
      .copy(Math.abs(normal.y) < 0.92 ? worldUp : worldRight)
      .cross(normal);
  }
  poolTangent.normalize();
  poolBitangent.copy(normal).cross(poolTangent).normalize();
  poolTangent.copy(poolBitangent).cross(normal).normalize();

  const incidence = Math.max(0.28, Math.abs(direction.dot(normal)));
  const stretch = Math.min(2.15, 1 / incidence);
  poolPosition.copy(point).addScaledVector(normal, 0.028);
  poolWorld.makeBasis(poolTangent, poolBitangent, normal);
  poolQuaternion.setFromRotationMatrix(poolWorld);
  poolScale.set(radius * stretch, radius, 1);
  poolWorld.compose(poolPosition, poolQuaternion, poolScale);

  pool.parent.updateWorldMatrix(true, false);
  poolParentInverse.copy(pool.parent.matrixWorld).invert();
  pool.matrixAutoUpdate = false;
  pool.matrix.copy(poolParentInverse).multiply(poolWorld);
  pool.updateMatrixWorld(true);
  pool.visible = true;
  return 1;
}
