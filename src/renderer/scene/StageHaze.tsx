"use client";

import type { Fixture, FixtureProfile } from "@/lighting/types";
import {
  createHazeLightSamples,
  MAX_HAZE_LIGHTS,
  updateHazeLightSamples,
} from "@/renderer/scene/hazeLights";
import { getStageTemplate } from "@/stage/templates";
import { useProjectStore } from "@/state/projectStore";
import { useViewportStore } from "@/state/viewportStore";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

const EMPTY_FIXTURES: Fixture[] = [];
const EMPTY_PROFILES: FixtureProfile[] = [];

const HAZE_VERTEX = `
varying vec3 vWorldPosition;

void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPosition = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const HAZE_FRAGMENT = `
uniform vec3 uCamPos;
uniform vec3 uBoxMin;
uniform vec3 uBoxMax;
uniform vec3 uFogColor;
uniform float uDensity;
uniform float uTime;
uniform int uLightCount;
uniform vec3 uLightPos[${MAX_HAZE_LIGHTS}];
uniform vec3 uLightDir[${MAX_HAZE_LIGHTS}];
uniform vec3 uLightColor[${MAX_HAZE_LIGHTS}];
uniform float uLightIntensity[${MAX_HAZE_LIGHTS}];
uniform float uLightCosOuter[${MAX_HAZE_LIGHTS}];
uniform float uLightCosInner[${MAX_HAZE_LIGHTS}];

varying vec3 vWorldPosition;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z
  );
}

vec2 intersectBox(vec3 origin, vec3 dir) {
  vec3 inv = 1.0 / dir;
  vec3 t0 = (uBoxMin - origin) * inv;
  vec3 t1 = (uBoxMax - origin) * inv;
  vec3 tsmaller = min(t0, t1);
  vec3 tbigger = max(t0, t1);
  float tNear = max(max(tsmaller.x, tsmaller.y), tsmaller.z);
  float tFar = min(min(tbigger.x, tbigger.y), tbigger.z);
  return vec2(tNear, tFar);
}

void main() {
  vec3 rayDir = normalize(vWorldPosition - uCamPos);
  vec2 hit = intersectBox(uCamPos, rayDir);
  float tNear = max(hit.x, 0.0);
  float tFar = hit.y;
  if (tFar <= tNear) {
    discard;
  }

  const int STEPS = 14;
  float stepSize = (tFar - tNear) / float(STEPS);
  vec3 accum = vec3(0.0);
  float transmittance = 1.0;

  for (int i = 0; i < STEPS; i++) {
    float t = tNear + (float(i) + 0.5) * stepSize;
    vec3 samplePos = uCamPos + rayDir * t;
    float height = clamp((samplePos.y - uBoxMin.y) / max(uBoxMax.y - uBoxMin.y, 0.001), 0.0, 1.0);
    float drift = noise(samplePos * 0.085 + vec3(uTime * 0.03, uTime * 0.015, -uTime * 0.02));
    float density = uDensity * (0.42 + 0.58 * drift) * mix(1.05, 0.55, height);
    vec3 lighting = uFogColor * 0.18;

    for (int lightIndex = 0; lightIndex < ${MAX_HAZE_LIGHTS}; lightIndex++) {
      if (lightIndex >= uLightCount) {
        break;
      }
      vec3 toSample = samplePos - uLightPos[lightIndex];
      float dist = length(toSample);
      vec3 lightRay = toSample / max(dist, 0.0001);
      float cone = smoothstep(uLightCosOuter[lightIndex], uLightCosInner[lightIndex], dot(lightRay, uLightDir[lightIndex]));
      float atten = uLightIntensity[lightIndex] / (1.0 + dist * 0.07 + dist * dist * 0.012);
      float scatter = pow(max(dot(-rayDir, uLightDir[lightIndex]), 0.0), 1.4) * 0.35 + 0.65;
      lighting += uLightColor[lightIndex] * cone * atten * scatter;
    }

    float absorb = density * stepSize;
    accum += lighting * absorb * transmittance;
    transmittance *= exp(-absorb * 1.15);
    if (transmittance < 0.04) {
      break;
    }
  }

  float alpha = clamp(1.0 - transmittance, 0.0, 0.82);
  if (alpha < 0.01) {
    discard;
  }
  gl_FragColor = vec4(accum, alpha);
}
`;

export function StageHaze() {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const showHaze = useViewportStore((state) => state.showHaze);
  const fixtures = useProjectStore(
    (state) => state.project?.fixtures ?? EMPTY_FIXTURES,
  );
  const profiles = useProjectStore(
    (state) => state.project?.profiles ?? EMPTY_PROFILES,
  );
  const templateId = useProjectStore(
    (state) => state.project?.stage.templateId ?? "edm-mainstage",
  );
  const environment = getStageTemplate(templateId).environment;
  const boxMin = useMemo(
    () =>
      new THREE.Vector3(
        environment.hazeMin.x,
        environment.hazeMin.y,
        environment.hazeMin.z,
      ),
    [environment.hazeMin.x, environment.hazeMin.y, environment.hazeMin.z],
  );
  const boxMax = useMemo(
    () =>
      new THREE.Vector3(
        environment.hazeMax.x,
        environment.hazeMax.y,
        environment.hazeMax.z,
      ),
    [environment.hazeMax.x, environment.hazeMax.y, environment.hazeMax.z],
  );
  const boxSize = useMemo(
    () => new THREE.Vector3().subVectors(boxMax, boxMin),
    [boxMax, boxMin],
  );
  const boxCenter = useMemo<[number, number, number]>(
    () => [
      (boxMin.x + boxMax.x) * 0.5,
      (boxMin.y + boxMax.y) * 0.5,
      (boxMin.z + boxMax.z) * 0.5,
    ],
    [boxMin, boxMax],
  );
  const samples = useMemo(() => createHazeLightSamples(), []);

  const uniforms = useMemo(
    () => ({
      uCamPos: { value: new THREE.Vector3() },
      uBoxMin: { value: boxMin.clone() },
      uBoxMax: { value: boxMax.clone() },
      uFogColor: { value: new THREE.Color(environment.fogColor) },
      uDensity: { value: environment.hazeDensity },
      uTime: { value: 0 },
      uLightCount: { value: 0 },
      uLightPos: { value: samples.map((sample) => sample.position) },
      uLightDir: { value: samples.map((sample) => sample.direction) },
      uLightColor: { value: samples.map((sample) => sample.color) },
      uLightIntensity: { value: samples.map((sample) => sample.intensity) },
      uLightCosOuter: { value: samples.map((sample) => sample.cosOuter) },
      uLightCosInner: { value: samples.map((sample) => sample.cosInner) },
    }),
    [samples, boxMin, boxMax, environment.fogColor, environment.hazeDensity],
  );

  useFrame(({ camera, clock }) => {
    const material = materialRef.current;
    if (!material || !showHaze) {
      return;
    }
    const lightCount = updateHazeLightSamples(samples, fixtures, profiles);
    material.uniforms.uCamPos.value.copy(camera.position);
    material.uniforms.uBoxMin.value.copy(boxMin);
    material.uniforms.uBoxMax.value.copy(boxMax);
    material.uniforms.uTime.value = clock.elapsedTime;
    material.uniforms.uLightCount.value = lightCount;
    for (let index = 0; index < MAX_HAZE_LIGHTS; index += 1) {
      const sample = samples[index];
      if (!sample) {
        continue;
      }
      material.uniforms.uLightIntensity.value[index] = sample.intensity;
      material.uniforms.uLightCosOuter.value[index] = sample.cosOuter;
      material.uniforms.uLightCosInner.value[index] = sample.cosInner;
    }
  });

  if (!showHaze) {
    return null;
  }

  return (
    <mesh position={boxCenter} raycast={() => undefined} renderOrder={2}>
      <boxGeometry args={[boxSize.x, boxSize.y, boxSize.z]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={HAZE_VERTEX}
        fragmentShader={HAZE_FRAGMENT}
        transparent
        depthWrite={false}
        side={THREE.BackSide}
        toneMapped={false}
      />
    </mesh>
  );
}
