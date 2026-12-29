"use client";

import type { FixtureState, FixtureType } from "@/lighting/types";
import {
  BeamSurfacePool,
  placeBeamSurfacePool,
  updateBeamSurfacePool,
} from "@/renderer/fixtures/BeamSurfacePool";
import { findBeamHit, type BeamHit } from "@/renderer/fixtures/beamHit";
import {
  SCENE_DEPTH_GLSL,
  SKIP_SCENE_DEPTH,
  sceneDepthUniforms,
} from "@/renderer/scene/sceneDepth";
import { stageAtmosphereUniforms } from "@/renderer/scene/stageAtmosphere";
import {
  GLSL_BEAM_PROFILE,
  GLSL_HASH_NOISE_FBM,
  GLSL_ROLLOFF,
} from "@/renderer/shaders/glslChunks";
import { getStageTemplate } from "@/stage/templates";
import { getLiveFixtureState } from "@/state/playbackStore";
import { useProjectStore } from "@/state/projectStore";
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

interface BeamConeProps {
  type: FixtureType;
  fixtureId: string;
  fallbackState: FixtureState;
  beamAngle: number;
}

const PROXY_OVERSIZE = 1.28;

const BEAM_VERTEX = `
varying vec3 vLocalPosition;

void main() {
  vLocalPosition = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const BEAM_MARCH_STEPS = 16;

const BEAM_FRAGMENT = `
${SCENE_DEPTH_GLSL}
${GLSL_HASH_NOISE_FBM}
${GLSL_ROLLOFF}
${GLSL_BEAM_PROFILE}
uniform vec3 uColor;
uniform float uIntensity;
uniform float uTightness;
uniform float uTime;
uniform float uLength;
uniform float uClipToHit;
uniform float uHaze;
uniform float uLensZ0;
uniform float uFalloff;
uniform float uExtinction;
uniform vec3 uCameraLocal;
uniform vec3 uHitPoint;
uniform vec3 uHitNormal;
uniform mat4 uModelMatrix;

varying vec3 vLocalPosition;

bool insideFiniteCone(vec3 p) {
  return p.y >= 0.0 && p.y <= 1.0 && dot(p.xz, p.xz) <= p.y * p.y;
}

vec2 intersectFiniteCone(vec3 ro, vec3 rd) {
  float tEnter = 0.0;
  float tExit = 1e4;

  if (abs(rd.y) < 1e-5) {
    if (ro.y < 0.0 || ro.y > 1.0) {
      return vec2(1.0, 0.0);
    }
  } else {
    float ty0 = (0.0 - ro.y) / rd.y;
    float ty1 = (1.0 - ro.y) / rd.y;
    tEnter = max(tEnter, min(ty0, ty1));
    tExit = min(tExit, max(ty0, ty1));
  }

  if (tEnter >= tExit) {
    return vec2(1.0, 0.0);
  }

  float a = dot(rd.xz, rd.xz) - rd.y * rd.y;
  float b = 2.0 * (dot(ro.xz, rd.xz) - ro.y * rd.y);
  float c = dot(ro.xz, ro.xz) - ro.y * ro.y;

  if (abs(a) < 1e-6) {
    if (abs(b) < 1e-6) {
      if (c > 0.0) {
        return vec2(1.0, 0.0);
      }
    } else {
      float tLinear = -c / b;
      if (b > 0.0) {
        tExit = min(tExit, tLinear);
      } else {
        tEnter = max(tEnter, tLinear);
      }
    }
  } else {
    float disc = b * b - 4.0 * a * c;
    if (disc < 0.0) {
      float mid = 0.5 * (tEnter + tExit);
      if (!insideFiniteCone(ro + rd * mid)) {
        return vec2(1.0, 0.0);
      }
    } else {
      float root = sqrt(disc);
      float t0 = (-b - root) / (2.0 * a);
      float t1 = (-b + root) / (2.0 * a);
      if (t0 > t1) {
        float swap = t0;
        t0 = t1;
        t1 = swap;
      }

      if (a > 0.0) {
        tEnter = max(tEnter, t0);
        tExit = min(tExit, t1);
      } else {
        float leftExit = min(tExit, t0);
        float rightEnter = max(tEnter, t1);
        bool leftHit = tEnter < leftExit;
        bool rightHit = rightEnter < tExit;
        if (leftHit) {
          tExit = leftExit;
        } else if (rightHit) {
          tEnter = rightEnter;
        } else {
          return vec2(1.0, 0.0);
        }
      }
    }
  }

  if (tEnter >= tExit) {
    return vec2(1.0, 0.0);
  }
  return vec2(tEnter, tExit);
}

void main() {
  vec3 rayOrigin = uCameraLocal;
  vec3 rayDir = normalize(vLocalPosition - uCameraLocal);
  vec2 span = intersectFiniteCone(rayOrigin, rayDir);
  if (span.y <= span.x) {
    discard;
  }

  float stepSize = (span.y - span.x) / float(${BEAM_MARCH_STEPS});
  float transmittance = 1.0;
  vec3 scattered = vec3(0.0);
  vec3 lightAxis = vec3(0.0, 1.0, 0.0);
  float cosTheta = dot(-rayDir, lightAxis);
  float phase = henyeyGreenstein(cosTheta, 0.34);
  float sceneDist = sceneHitDistance();
  float viewGrazing = 1.0 - smoothstep(0.01, 0.42, abs(dot(rayDir, lightAxis)));
  float hullSoft = mix(0.88, 1.0, viewGrazing);
  float hazeAmp = 0.72 + uHaze * 1.35;
  vec3 turbScroll = vec3(uTime * 0.06, uTime * 0.035, uTime * 0.045);

  for (int i = 0; i < ${BEAM_MARCH_STEPS}; i++) {
    float t = span.x + (float(i) + 0.5) * stepSize;
    vec3 samplePos = rayOrigin + rayDir * t;
    if (!insideFiniteCone(samplePos)) {
      continue;
    }

    vec3 worldPos = (uModelMatrix * vec4(samplePos, 1.0)).xyz;
    if (uClipToHit > 0.5 && dot(worldPos - uHitPoint, uHitNormal) < -0.01) {
      continue;
    }

    float sampleDist = length(worldPos - cameraPosition);
    float depthFade = 1.0;
    float landing = 0.0;
    if (uHasDepth > 0.5 && sceneDist < 1e4) {
      if (sampleDist > sceneDist + 0.03) {
        continue;
      }
      depthFade = 1.0 - smoothstep(sceneDist - 0.32, sceneDist + 0.02, sampleDist);
      landing = 1.0 - smoothstep(0.0, 0.9, max(sceneDist - sampleDist, 0.0));
    }

    float coneRadius = max(samplePos.y + uLensZ0, 0.015);
    float radial = length(samplePos.xz) / coneRadius;
    float profile = beamRadialProfile(radial) * exp(-radial * radial * (uTightness * 0.12));
    float axialDist = samplePos.y * uLength;
    float axial = 1.0 / (0.12 + axialDist * uFalloff + axialDist * axialDist * uFalloff * 4.0);
    float lensCore = exp(-axialDist * 0.11) * 2.2 + 1.0;
    float sourceFade = smoothstep(0.0, 0.045, samplePos.y);
    float endFade = 1.0 - smoothstep(0.78, 0.98, samplePos.y);
    float contact = 1.0;
    if (uClipToHit > 0.5) {
      float planeDistance = dot(worldPos - uHitPoint, uHitNormal);
      contact = smoothstep(0.0, 0.26, planeDistance);
      contact = mix(0.5, 1.0, contact);
    } else {
      contact = endFade;
    }
    contact *= depthFade;
    contact *= 1.0 + landing * 2.1;

    vec3 noisePos = worldPos * 0.09 + turbScroll;
    float turbulence = mix(1.0, 0.86 + 0.14 * fbm3(noisePos), 0.55);
    float density = profile * axial * sourceFade * contact * turbulence * hazeAmp * hullSoft * lensCore;
    float stepWorld = stepSize * uLength;
    float extinction = density * stepWorld * 1.72 * uIntensity;
    float absorbed = 1.0 - exp(-extinction);
    float towardCam = exp(-uExtinction * sampleDist * 0.006);
    scattered += absorbed * transmittance * towardCam * uColor * (1.05 + phase * 0.82);
    transmittance *= exp(-extinction);
    if (transmittance < 0.015) {
      break;
    }
  }

  float alpha = 1.0 - transmittance;
  if (alpha < 0.006) {
    discard;
  }

  vec3 outLight = softRolloff(scattered, 3.4);
  gl_FragColor = vec4(outLight, clamp(alpha, 0.0, 0.58));
}
`;

const scratchOrigin = new THREE.Vector3();
const scratchAxis = new THREE.Vector3();
const scratchDirection = new THREE.Vector3();
const scratchCamera = new THREE.Vector3();
const scratchHit: BeamHit = {
  point: new THREE.Vector3(),
  normal: new THREE.Vector3(),
  distance: 0,
};
const scratchColor = new THREE.Color();

export function beamHalfAngle(beamAngle: number): number {
  return (beamAngle * Math.PI) / 360;
}

export function beamRange(type: FixtureType): number {
  switch (type) {
    case "moving-head-beam":
    case "moving-head-spot":
    case "moving-head-wash":
    case "laser":
      return 48;
    case "led-bar":
    case "led-strip":
      return 22;
    case "blinder":
    case "strobe":
      return 16;
  }
}

function beamTightness(type: FixtureType): number {
  switch (type) {
    case "moving-head-beam":
      return 7.2;
    case "moving-head-spot":
      return 6.2;
    case "moving-head-wash":
      return 6.8;
    case "led-bar":
    case "led-strip":
      return 5.6;
    case "laser":
      return 8;
    case "blinder":
      return 3.6;
    case "strobe":
      return 3.8;
  }
}

function beamScatter(type: FixtureType): number {
  switch (type) {
    case "moving-head-beam":
      return 1.62;
    case "moving-head-spot":
      return 1.65;
    case "moving-head-wash":
      return 1.05;
    case "led-bar":
    case "led-strip":
      return 0.62;
    case "laser":
      return 1.55;
    case "blinder":
      return 1.45;
    case "strobe":
      return 1.05;
  }
}

function beamPoolRadius(
  type: FixtureType,
  throwDistance: number,
  halfAngle: number,
): number {
  const footprint = Math.max(throwDistance * Math.tan(halfAngle), 0.12);
  const halo = footprint * 1.7;
  switch (type) {
    case "moving-head-beam":
      return Math.min(2.1, Math.max(0.38, halo));
    case "moving-head-spot":
      return Math.min(3.6, Math.max(0.55, halo));
    case "moving-head-wash":
      return Math.min(6.8, Math.max(1.05, halo));
    default:
      return Math.min(2.4, Math.max(0.3, halo));
  }
}

function beamLensRadius(type: FixtureType): number {
  switch (type) {
    case "moving-head-beam":
      return 0.11;
    case "moving-head-spot":
      return 0.14;
    case "moving-head-wash":
      return 0.16;
    case "led-bar":
    case "led-strip":
      return 0.09;
    case "blinder":
      return 0.2;
    case "strobe":
      return 0.18;
    case "laser":
      return 0.04;
  }
}

function beamPoolIntensity(
  type: FixtureType,
  dimmer: number,
  ground: boolean,
): number {
  const surface = ground ? 1 : 0.34;
  switch (type) {
    case "moving-head-beam":
      return dimmer * surface * 2.35;
    case "moving-head-spot":
      return dimmer * surface * 2.1;
    case "moving-head-wash":
      return dimmer * surface * 1.55;
    default:
      return dimmer * surface * 1.25;
  }
}

export function BeamCone({
  type,
  fixtureId,
  fallbackState,
  beamAngle,
}: BeamConeProps) {
  const range = beamRange(type);
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const poolRef = useRef<THREE.Mesh>(null);

  const geometry = useMemo(() => {
    const cone = new THREE.ConeGeometry(1, 1, 32, 1, false);
    cone.translate(0, -0.5, 0);
    cone.rotateX(Math.PI);
    return cone;
  }, []);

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
      uTightness: { value: beamTightness(type) },
      uTime: { value: 0 },
      uLength: { value: range },
      uClipToHit: { value: 0 },
      uHaze: stageAtmosphereUniforms.uHaze,
      uLensZ0: { value: 0.04 },
      uFalloff: { value: 0.012 },
      uExtinction: { value: 0.035 },
      uCameraLocal: { value: new THREE.Vector3() },
      uHitPoint: { value: new THREE.Vector3() },
      uHitNormal: { value: new THREE.Vector3(0, 1, 0) },
      uModelMatrix: { value: new THREE.Matrix4() },
      uDepthTexture: sceneDepthUniforms.uDepthTexture,
      uResolution: sceneDepthUniforms.uResolution,
      uInverseProjection: sceneDepthUniforms.uInverseProjection,
      uInverseView: sceneDepthUniforms.uInverseView,
      uHasDepth: sceneDepthUniforms.uHasDepth,
    }),
    [
      fallbackState.color.b,
      fallbackState.color.g,
      fallbackState.color.r,
      fallbackState.dimmer,
      range,
      type,
    ],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    const material = materialRef.current;
    if (!mesh) {
      return;
    }
    const halfAngle = beamHalfAngle(beamAngle);
    const proxyRadius = Math.tan(halfAngle) * range * PROXY_OVERSIZE;
    mesh.scale.set(proxyRadius, range, proxyRadius);
    if (material) {
      const lensRadius = beamLensRadius(type);
      material.uniforms.uLensZ0.value = lensRadius / Math.max(range, 0.5);
      material.uniforms.uHaze = stageAtmosphereUniforms.uHaze;
      material.uniforms.uDepthTexture = sceneDepthUniforms.uDepthTexture;
      material.uniforms.uResolution = sceneDepthUniforms.uResolution;
      material.uniforms.uInverseProjection =
        sceneDepthUniforms.uInverseProjection;
      material.uniforms.uInverseView = sceneDepthUniforms.uInverseView;
      material.uniforms.uHasDepth = sceneDepthUniforms.uHasDepth;
    }
  }, [beamAngle, range, type]);

  useFrame(({ camera, clock }) => {
    const state = getLiveFixtureState(fixtureId) ?? fallbackState;
    const mesh = meshRef.current;
    const material = materialRef.current;
    if (!mesh || !material) {
      return;
    }

    const visible = state.dimmer > 0.02;
    mesh.visible = visible;
    const pool = poolRef.current;
    if (!visible) {
      if (pool) {
        pool.visible = false;
      }
      return;
    }

    const zoomScale = 0.78 + state.zoom * 0.42;
    const halfAngle = beamHalfAngle(beamAngle) * zoomScale;

    scratchColor.setRGB(state.color.r, state.color.g, state.color.b);
    material.uniforms.uColor.value.copy(scratchColor);
    material.uniforms.uIntensity.value = Math.max(
      0.1,
      state.dimmer * beamScatter(type),
    );
    material.uniforms.uTime.value = clock.elapsedTime;

    mesh.updateWorldMatrix(true, false);
    scratchOrigin.set(0, 0, 0);
    scratchAxis.set(0, 1, 0);
    mesh.localToWorld(scratchOrigin);
    mesh.localToWorld(scratchAxis);
    scratchDirection.copy(scratchAxis).sub(scratchOrigin);
    const axisLength = Math.max(scratchDirection.length(), 0.001);
    scratchDirection.multiplyScalar(1 / axisLength);

    const project = useProjectStore.getState().project;
    const indoor = project
      ? getStageTemplate(project.stage.templateId).environment.indoor
      : true;
    const hit = findBeamHit(
      scratchOrigin,
      scratchDirection,
      range,
      project?.stage.objects ?? [],
      indoor ? 0.08 : 0,
      scratchHit,
    );

    const throwDistance = hit ? hit.distance : range;
    const proxyLength = throwDistance;
    const proxyRadius = Math.tan(halfAngle) * proxyLength * PROXY_OVERSIZE;
    mesh.scale.set(
      Math.max(proxyRadius, 0.02),
      Math.max(proxyLength, 0.2),
      Math.max(proxyRadius, 0.02),
    );
    material.uniforms.uLensZ0.value =
      beamLensRadius(type) / Math.max(proxyLength, 0.5);
    mesh.updateWorldMatrix(true, false);

    scratchCamera.copy(camera.position);
    mesh.worldToLocal(scratchCamera);
    material.uniforms.uCameraLocal.value.copy(scratchCamera);
    material.uniforms.uLength.value = proxyLength;
    material.uniforms.uModelMatrix.value.copy(mesh.matrixWorld);

    if (hit) {
      material.uniforms.uClipToHit.value = 1;
      material.uniforms.uHitPoint.value.copy(hit.point);
      material.uniforms.uHitNormal.value.copy(hit.normal);
      if (pool) {
        placeBeamSurfacePool(
          pool,
          hit.point,
          hit.normal,
          scratchDirection,
          beamPoolRadius(type, throwDistance, halfAngle),
        );
        updateBeamSurfacePool(
          pool,
          scratchColor,
          beamPoolIntensity(type, state.dimmer, hit.normal.y > 0.45),
          1,
        );
      }
    } else {
      material.uniforms.uClipToHit.value = 0;
      if (pool) {
        pool.visible = false;
      }
    }
  });

  return (
    <>
      <mesh
        ref={meshRef}
        geometry={geometry}
        raycast={() => undefined}
        visible={fallbackState.dimmer > 0.02}
        frustumCulled={false}
        userData={{ [SKIP_SCENE_DEPTH]: true }}
      >
        <shaderMaterial
          ref={materialRef}
          uniforms={uniforms}
          vertexShader={BEAM_VERTEX}
          fragmentShader={BEAM_FRAGMENT}
          transparent
          depthWrite={false}
          depthTest={false}
          blending={THREE.AdditiveBlending}
          side={THREE.BackSide}
          toneMapped={false}
        />
      </mesh>
      <BeamSurfacePool poolRef={poolRef} />
    </>
  );
}
