"use client";

import { degreesToRadians } from "@/core/math";
import type { Fixture, FixtureState } from "@/lighting/types";
import { rgbToHex } from "@/renderer/coords";
import {
  BeamSurfacePool,
  updateBeamSurfacePool,
} from "@/renderer/fixtures/BeamSurfacePool";
import { findBeamHit, type BeamHit } from "@/renderer/fixtures/beamHit";
import {
  SCENE_DEPTH_GLSL,
  SKIP_SCENE_DEPTH,
  sceneDepthUniforms,
} from "@/renderer/scene/sceneDepth";
import { stageAtmosphereUniforms } from "@/renderer/scene/stageAtmosphere";
import { GLSL_HASH_NOISE_FBM, GLSL_ROLLOFF } from "@/renderer/shaders/glslChunks";
import { getStageTemplate } from "@/stage/templates";
import { getLiveFixtureState } from "@/state/playbackStore";
import { useProjectStore } from "@/state/projectStore";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Group, MeshStandardMaterial } from "three";
import * as THREE from "three";

interface LaserFixtureProps {
  fixture: Fixture;
}

function resolveState(fixture: Fixture): FixtureState {
  return getLiveFixtureState(fixture.id) ?? fixture.state;
}

const BEAM_COUNT = 7;
const BEAM_LENGTH = 22;
const LASER_RANGE = 48;

const LASER_VERTEX = `
varying vec3 vLocalPosition;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vLocalPosition = position;
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPosition = worldPosition.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = cameraPosition - worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const LASER_FRAGMENT = `
${SCENE_DEPTH_GLSL}
${GLSL_HASH_NOISE_FBM}
${GLSL_ROLLOFF}
uniform vec3 uColor;
uniform float uIntensity;
uniform float uLength;
uniform float uSoftness;
uniform float uTime;
uniform float uHaze;

varying vec3 vLocalPosition;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  float sceneDist = sceneHitDistance();
  float fragDist = length(vWorldPosition - cameraPosition);
  if (uHasDepth > 0.5 && fragDist > sceneDist + 0.04) {
    discard;
  }

  float along = clamp(vLocalPosition.z / max(uLength, 0.001), 0.0, 1.0);
  float facing = abs(dot(normalize(vWorldNormal), normalize(vViewDir)));
  float body = pow(facing, mix(0.2, 0.65, uSoftness));
  float core = pow(facing, mix(4.2, 1.8, uSoftness));
  float fade = pow(1.0 - along, 0.24);
  float scatter = 0.72 + 0.28 * fbm3(vWorldPosition * 0.38 + vec3(0.0, uTime * 0.12, uTime * 0.08));
  float haze = mix(0.35, 1.0, uHaze);
  float alpha = (body * 0.38 + core * 1.05) * fade * uIntensity * scatter * haze;
  if (alpha < 0.008) {
    discard;
  }
  vec3 light = softRolloff(uColor * (0.9 + core * 1.35), 2.2);
  gl_FragColor = vec4(light, clamp(alpha, 0.0, 0.96));
}
`;

const scratchOrigin = new THREE.Vector3();
const scratchTip = new THREE.Vector3();
const scratchDirection = new THREE.Vector3();
const scratchHit: BeamHit = {
  point: new THREE.Vector3(),
  normal: new THREE.Vector3(),
  distance: 0,
};
const scratchPoolPosition = new THREE.Vector3();
const scratchParentInverse = new THREE.Matrix4();
const scratchPoolWorld = new THREE.Matrix4();
const scratchPoolQuaternion = new THREE.Quaternion();
const scratchPoolScale = new THREE.Vector3();
const scratchUp = new THREE.Vector3(0, 0, 1);
const scratchColor = new THREE.Color();

export function LaserFixture({ fixture }: LaserFixtureProps) {
  const panRef = useRef<Group>(null);
  const tiltRef = useRef<Group>(null);
  const beamsRef = useRef<Group>(null);
  const apertureRef = useRef<THREE.Mesh>(null);
  const poolRefs = useRef<Array<THREE.Mesh | null>>([]);
  const initial = resolveState(fixture);
  const color = rgbToHex(initial.color.r, initial.color.g, initial.color.b);
  const beamGeometry = useMemo(() => {
    const geometry = new THREE.CylinderGeometry(
      0.018,
      0.028,
      BEAM_LENGTH,
      12,
      1,
      true,
    );
    geometry.translate(0, BEAM_LENGTH / 2, 0);
    geometry.rotateX(Math.PI / 2);
    return geometry;
  }, []);
  const glowGeometry = useMemo(() => {
    const geometry = new THREE.CylinderGeometry(
      0.048,
      0.09,
      BEAM_LENGTH,
      12,
      1,
      true,
    );
    geometry.translate(0, BEAM_LENGTH / 2, 0);
    geometry.rotateX(Math.PI / 2);
    return geometry;
  }, []);
  const beamUniforms = useMemo(
    () => ({
      uColor: {
        value: new THREE.Color(
          initial.color.r,
          initial.color.g,
          initial.color.b,
        ),
      },
      uIntensity: { value: initial.dimmer },
      uLength: { value: BEAM_LENGTH },
      uSoftness: { value: 0.08 },
      uTime: stageAtmosphereUniforms.uTime,
      uHaze: stageAtmosphereUniforms.uHaze,
      uDepthTexture: sceneDepthUniforms.uDepthTexture,
      uResolution: sceneDepthUniforms.uResolution,
      uInverseProjection: sceneDepthUniforms.uInverseProjection,
      uInverseView: sceneDepthUniforms.uInverseView,
      uHasDepth: sceneDepthUniforms.uHasDepth,
    }),
    [initial.color.b, initial.color.g, initial.color.r, initial.dimmer],
  );
  const glowUniforms = useMemo(
    () => ({
      uColor: {
        value: new THREE.Color(
          initial.color.r,
          initial.color.g,
          initial.color.b,
        ),
      },
      uIntensity: { value: initial.dimmer * 0.55 },
      uLength: { value: BEAM_LENGTH },
      uSoftness: { value: 0.82 },
      uTime: stageAtmosphereUniforms.uTime,
      uHaze: stageAtmosphereUniforms.uHaze,
      uDepthTexture: sceneDepthUniforms.uDepthTexture,
      uResolution: sceneDepthUniforms.uResolution,
      uInverseProjection: sceneDepthUniforms.uInverseProjection,
      uInverseView: sceneDepthUniforms.uInverseView,
      uHasDepth: sceneDepthUniforms.uHasDepth,
    }),
    [initial.color.b, initial.color.g, initial.color.r, initial.dimmer],
  );
  const poolCallbacks = useMemo(
    () =>
      Array.from(
        { length: BEAM_COUNT },
        (_, index) => (mesh: THREE.Mesh | null) => {
          poolRefs.current[index] = mesh;
        },
      ),
    [],
  );

  useEffect(() => {
    return () => {
      beamGeometry.dispose();
      glowGeometry.dispose();
    };
  }, [beamGeometry, glowGeometry]);

  useFrame(() => {
    const state = resolveState(fixture);
    if (panRef.current) {
      panRef.current.rotation.y = degreesToRadians(state.pan);
    }
    if (tiltRef.current) {
      tiltRef.current.rotation.x = degreesToRadians(state.tilt);
    }
    const nextColor = rgbToHex(state.color.r, state.color.g, state.color.b);
    const aperture = apertureRef.current?.material as
      | MeshStandardMaterial
      | undefined;
    if (aperture) {
      aperture.color.set(nextColor);
      aperture.emissive.set(nextColor);
      aperture.emissiveIntensity = 0.4 + state.dimmer * 3.4;
    }

    scratchColor.setRGB(state.color.r, state.color.g, state.color.b);

    const beams = beamsRef.current;
    if (!beams) {
      return;
    }
    beams.traverse((object) => {
      const material = (object as THREE.Mesh).material as
        | THREE.ShaderMaterial
        | undefined;
      if (!material?.uniforms?.uSoftness) {
        return;
      }
      material.uniforms.uColor.value.copy(scratchColor);
      material.uniforms.uIntensity.value =
        material.uniforms.uSoftness.value > 0.4
          ? state.dimmer * 0.28
          : state.dimmer * 0.78;
    });
    beams.visible = state.dimmer > 0.03;
    const fan = 0.08 + state.zoom * 0.22;
    const project = useProjectStore.getState().project;
    const indoor = project
      ? getStageTemplate(project.stage.templateId).environment.indoor
      : true;

    beams.children.forEach((child, index) => {
      if (index >= BEAM_COUNT) {
        return;
      }
      const spread = (index / (BEAM_COUNT - 1) - 0.5) * fan;
      child.rotation.y = spread;
      child.updateWorldMatrix(true, false);

      const pool = poolRefs.current[index] ?? null;
      if (!pool || !pool.parent || state.dimmer <= 0.03) {
        if (pool) {
          pool.visible = false;
        }
        return;
      }

      child.scale.set(1, 1, 1);
      child.updateWorldMatrix(true, false);
      scratchOrigin.set(0, 0, 0);
      scratchTip.set(0, 0, BEAM_LENGTH);
      child.localToWorld(scratchOrigin);
      child.localToWorld(scratchTip);
      scratchDirection.copy(scratchTip).sub(scratchOrigin);
      const worldLength = Math.max(scratchDirection.length(), 0.001);
      scratchDirection.multiplyScalar(1 / worldLength);

      const hit = findBeamHit(
        scratchOrigin,
        scratchDirection,
        LASER_RANGE,
        project?.stage.objects ?? [],
        indoor ? 0.08 : 0,
        scratchHit,
      );
      const throwDistance = hit ? hit.distance : LASER_RANGE;
      child.scale.z = throwDistance / BEAM_LENGTH;
      if (!hit) {
        pool.visible = false;
        return;
      }

      scratchPoolPosition.copy(hit.point).addScaledVector(hit.normal, 0.025);
      scratchPoolQuaternion.setFromUnitVectors(scratchUp, hit.normal);
      scratchPoolScale.set(0.16, 0.16, 1);
      scratchPoolWorld.compose(
        scratchPoolPosition,
        scratchPoolQuaternion,
        scratchPoolScale,
      );
      pool.parent.updateWorldMatrix(true, false);
      scratchParentInverse.copy(pool.parent.matrixWorld).invert();
      pool.matrixAutoUpdate = false;
      pool.matrix.copy(scratchParentInverse).multiply(scratchPoolWorld);
      pool.updateMatrixWorld(true);
      pool.visible = true;
      updateBeamSurfacePool(
        pool,
        scratchColor,
        state.dimmer * (index === Math.floor(BEAM_COUNT / 2) ? 0.7 : 0.4),
        1,
      );
    });
  });

  return (
    <group>
      <mesh position={[0, -0.12, 0]}>
        <boxGeometry args={[0.14, 0.08, 0.18]} />
        <meshStandardMaterial color="#1c222a" metalness={0.8} roughness={0.28} />
      </mesh>
      <mesh position={[0, -0.06, 0.02]} rotation={[0.35, 0, 0]}>
        <boxGeometry args={[0.1, 0.04, 0.12]} />
        <meshStandardMaterial color="#5a626c" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh>
        <boxGeometry args={[0.42, 0.22, 0.34]} />
        <meshStandardMaterial color="#10141a" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.14, 0]}>
        <boxGeometry args={[0.18, 0.08, 0.12]} />
        <meshStandardMaterial
          color="#2a313a"
          metalness={0.6}
          roughness={0.32}
        />
      </mesh>
      <mesh position={[0, 0.02, 0.19]}>
        <boxGeometry args={[0.12, 0.1, 0.012]} />
        <meshStandardMaterial
          color="#06080c"
          metalness={0.4}
          roughness={0.2}
          transparent
          opacity={0.92}
        />
      </mesh>
      <group ref={panRef} rotation={[0, degreesToRadians(initial.pan), 0]}>
        <group ref={tiltRef} rotation={[degreesToRadians(initial.tilt), 0, 0]}>
          <mesh
            ref={apertureRef}
            position={[0, 0, 0.18]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.045, 0.05, 0.04, 16]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.4 + initial.dimmer * 3.4}
              toneMapped={false}
            />
          </mesh>
          <group ref={beamsRef} position={[0, 0, 0.2]}>
            {Array.from({ length: BEAM_COUNT }, (_, index) => (
              <group key={index}>
                <mesh
                  geometry={beamGeometry}
                  raycast={() => undefined}
                  userData={{ [SKIP_SCENE_DEPTH]: true }}
                >
                  <shaderMaterial
                    uniforms={beamUniforms}
                    vertexShader={LASER_VERTEX}
                    fragmentShader={LASER_FRAGMENT}
                    transparent
                    depthWrite={false}
                    depthTest
                    blending={THREE.AdditiveBlending}
                    side={THREE.FrontSide}
                    toneMapped={false}
                  />
                </mesh>
                <mesh
                  geometry={glowGeometry}
                  raycast={() => undefined}
                  userData={{ [SKIP_SCENE_DEPTH]: true }}
                >
                  <shaderMaterial
                    uniforms={glowUniforms}
                    vertexShader={LASER_VERTEX}
                    fragmentShader={LASER_FRAGMENT}
                    transparent
                    depthWrite={false}
                    depthTest
                    blending={THREE.AdditiveBlending}
                    side={THREE.FrontSide}
                    toneMapped={false}
                  />
                </mesh>
                <BeamSurfacePool poolRef={poolCallbacks[index]} />
              </group>
            ))}
          </group>
        </group>
      </group>
    </group>
  );
}
