"use client";

import { degreesToRadians } from "@/core/math";
import {
  MOVING_HEAD_TILT_PIVOT_Y,
  movingHeadIrisOffset,
  movingHeadMetrics,
} from "@/lighting/movingHead";
import type { Fixture, FixtureProfile, FixtureState } from "@/lighting/types";
import { rgbToHex } from "@/renderer/coords";
import { BeamCone } from "@/renderer/fixtures/BeamCone";
import { FixtureAccentLight } from "@/renderer/fixtures/FixtureAccentLight";
import { LensGlowSprite } from "@/renderer/fixtures/LensGlowSprite";
import { getLiveFixtureState } from "@/state/playbackStore";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, Mesh, MeshStandardMaterial } from "three";

const housing = {
  color: "#12151a",
  metalness: 0.82,
  roughness: 0.28,
};

const yokeMetal = {
  color: "#1c2128",
  metalness: 0.74,
  roughness: 0.32,
};

interface MovingHeadFixtureProps {
  fixture: Fixture;
  profile: FixtureProfile;
  showBeam: boolean;
}

function resolveState(fixture: Fixture): FixtureState {
  return getLiveFixtureState(fixture.id) ?? fixture.state;
}

export function MovingHeadFixture({
  fixture,
  profile,
  showBeam,
}: MovingHeadFixtureProps) {
  const panRef = useRef<Group>(null);
  const tiltRef = useRef<Group>(null);
  const lensRef = useRef<Mesh>(null);
  const glowRef = useRef<Mesh>(null);
  const metrics = movingHeadMetrics(fixture.type);
  const irisOffset = movingHeadIrisOffset(fixture.type);
  const initial = resolveState(fixture);
  const lensColor = rgbToHex(initial.color.r, initial.color.g, initial.color.b);

  useFrame(() => {
    const state = resolveState(fixture);
    if (panRef.current) {
      panRef.current.rotation.y = degreesToRadians(state.pan);
    }
    if (tiltRef.current) {
      tiltRef.current.rotation.x = degreesToRadians(state.tilt);
    }
    const color = rgbToHex(state.color.r, state.color.g, state.color.b);
    const lensMaterial = lensRef.current?.material as
      | MeshStandardMaterial
      | undefined;
    if (lensMaterial) {
      lensMaterial.color.set(color);
      lensMaterial.emissive.set(color);
      lensMaterial.emissiveIntensity = 0.55 + state.dimmer * 2.4;
    }
    const glowMaterial = glowRef.current?.material as
      | MeshStandardMaterial
      | undefined;
    if (glowMaterial) {
      glowMaterial.color.set(color);
      glowMaterial.emissive.set(color);
      glowMaterial.emissiveIntensity = state.dimmer * 3.2;
      glowMaterial.opacity = 0.12 + state.dimmer * 0.55;
    }
  });

  return (
    <group>
      <mesh position={[0, 0.04, -0.08]} rotation={[0.18, 0, 0]}>
        <boxGeometry args={[0.36, 0.05, 0.22]} />
        <meshStandardMaterial {...housing} />
      </mesh>
      <mesh position={[0, 0.06, -0.2]}>
        <boxGeometry args={[0.28, 0.14, 0.02]} />
        <meshStandardMaterial
          color="#0a0c10"
          metalness={0.35}
          roughness={0.55}
        />
      </mesh>
      {[-0.11, 0.11].map((x) => (
        <mesh key={x} position={[x, 0.055, -0.205]}>
          <boxGeometry args={[0.045, 0.04, 0.012]} />
          <meshStandardMaterial
            color="#2a3544"
            emissive="#1a2838"
            emissiveIntensity={0.25}
          />
        </mesh>
      ))}
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[0.08, 0.18, 0.05]} />
        <meshStandardMaterial {...yokeMetal} />
      </mesh>
      <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.07, 0.016, 8, 18]} />
        <meshStandardMaterial
          color="#8b9098"
          metalness={0.9}
          roughness={0.22}
        />
      </mesh>
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.17, 0.19, 0.14, 24]} />
        <meshStandardMaterial {...housing} />
      </mesh>
      <mesh position={[0, 0.145, 0]}>
        <cylinderGeometry args={[0.145, 0.145, 0.03, 24]} />
        <meshStandardMaterial color="#2a313a" metalness={0.7} roughness={0.3} />
      </mesh>
      {[-0.12, 0.12].map((x) => (
        <mesh key={x} position={[x, 0.02, 0.16]}>
          <boxGeometry args={[0.04, 0.03, 0.05]} />
          <meshStandardMaterial
            color="#0d1014"
            metalness={0.4}
            roughness={0.5}
          />
        </mesh>
      ))}
      <group ref={panRef} rotation={[0, degreesToRadians(initial.pan), 0]}>
        <mesh position={[-0.175, -0.14, 0]}>
          <boxGeometry args={[0.045, 0.42, 0.09]} />
          <meshStandardMaterial {...yokeMetal} />
        </mesh>
        <mesh position={[0.175, -0.14, 0]}>
          <boxGeometry args={[0.045, 0.42, 0.09]} />
          <meshStandardMaterial {...yokeMetal} />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <boxGeometry args={[0.4, 0.05, 0.1]} />
          <meshStandardMaterial {...yokeMetal} />
        </mesh>
        <mesh position={[-0.175, -0.34, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.035, 0.035, 0.05, 12]} />
          <meshStandardMaterial
            color="#3a424c"
            metalness={0.8}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0.175, -0.34, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.035, 0.035, 0.05, 12]} />
          <meshStandardMaterial
            color="#3a424c"
            metalness={0.8}
            roughness={0.25}
          />
        </mesh>
        <group
          ref={tiltRef}
          position={[0, MOVING_HEAD_TILT_PIVOT_Y, 0]}
          rotation={[degreesToRadians(initial.tilt), 0, 0]}
        >
          {fixture.type === "moving-head-wash" ? (
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry
                args={[
                  metrics.headRadius,
                  metrics.headRadius * 0.92,
                  metrics.headLength,
                  24,
                ]}
              />
              <meshStandardMaterial
                color="#1a1620"
                metalness={0.62}
                roughness={0.3}
              />
            </mesh>
          ) : (
            <mesh>
              <boxGeometry
                args={[
                  metrics.headRadius * 2.05,
                  metrics.headRadius * 1.85,
                  metrics.headLength,
                ]}
              />
              <meshStandardMaterial
                color={
                  fixture.type === "moving-head-spot" ? "#17191e" : "#101318"
                }
                metalness={0.64}
                roughness={0.3}
              />
            </mesh>
          )}
          {[-0.08, 0, 0.08].map((z) => (
            <mesh key={z} position={[0, metrics.headRadius * 0.95, z * 0.7]}>
              <boxGeometry args={[metrics.headRadius * 1.5, 0.012, 0.018]} />
              <meshStandardMaterial
                color="#2c333c"
                metalness={0.55}
                roughness={0.4}
              />
            </mesh>
          ))}
          <mesh
            position={[0, 0, -metrics.headLength * 0.52]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry
              args={[
                metrics.headRadius * 0.72,
                metrics.headRadius * 0.78,
                0.05,
                16,
              ]}
            />
            <meshStandardMaterial
              color="#0c0e12"
              metalness={0.5}
              roughness={0.45}
            />
          </mesh>
          <mesh
            position={[0, 0, metrics.headLength * 0.52]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry
              args={[
                metrics.lensRadius + 0.018,
                metrics.lensRadius + 0.03,
                0.07,
                24,
              ]}
            />
            <meshStandardMaterial
              color="#1a1e24"
              metalness={0.7}
              roughness={0.28}
            />
          </mesh>
          <mesh
            ref={lensRef}
            position={[0, 0, metrics.headLength * 0.58]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry
              args={[metrics.lensRadius, metrics.lensRadius * 0.92, 0.035, 24]}
            />
            <meshStandardMaterial
              color={lensColor}
              emissive={lensColor}
              emissiveIntensity={0.55 + initial.dimmer * 2.4}
              toneMapped={false}
            />
          </mesh>
          <mesh ref={glowRef} position={[0, 0, metrics.headLength * 0.62]}>
            <circleGeometry args={[metrics.lensRadius * 1.35, 24]} />
            <meshStandardMaterial
              color={lensColor}
              emissive={lensColor}
              emissiveIntensity={initial.dimmer * 3.2}
              transparent
              opacity={0.12 + initial.dimmer * 0.55}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <group position={[0, 0, irisOffset]} rotation={[Math.PI / 2, 0, 0]}>
            {showBeam ? (
              <BeamCone
                type={fixture.type}
                fixtureId={fixture.id}
                fallbackState={fixture.state}
                beamAngle={profile.beamAngle}
              />
            ) : null}
            <LensGlowSprite
              fixtureId={fixture.id}
              fallbackState={fixture.state}
              radius={metrics.lensRadius * 1.1}
              forward={metrics.headLength * 0.58}
              strength={fixture.type === "moving-head-beam" ? 1.35 : 1}
            />
            <FixtureAccentLight fixture={fixture} />
          </group>
        </group>
      </group>
    </group>
  );
}
