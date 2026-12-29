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
import {
  bezelDark,
  emissiveLens,
  fixtureChrome,
  fixtureMatte,
  fixtureMetal,
  fixtureRubber,
} from "@/renderer/fixtures/hardware/materials";
import { LensGlowSprite } from "@/renderer/fixtures/LensGlowSprite";
import { getLiveFixtureState } from "@/state/playbackStore";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, Mesh, MeshStandardMaterial } from "three";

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
  const irisGlowRef = useRef<Mesh>(null);
  const metrics = movingHeadMetrics(fixture.type);
  const irisOffset = movingHeadIrisOffset(fixture.type);
  const initial = resolveState(fixture);
  const isWash = fixture.type === "moving-head-wash";
  const isSpot = fixture.type === "moving-head-spot";
  const lensColor = rgbToHex(initial.color.r, initial.color.g, initial.color.b);
  const lensMat = emissiveLens(lensColor, initial.dimmer, isWash ? 0.85 : 1.15);

  useFrame(() => {
    const state = resolveState(fixture);
    if (panRef.current) {
      panRef.current.rotation.y = degreesToRadians(state.pan);
    }
    if (tiltRef.current) {
      tiltRef.current.rotation.x = degreesToRadians(state.tilt);
    }
    const lensMaterial = lensRef.current?.material as MeshStandardMaterial | undefined;
    const irisMaterial = irisGlowRef.current?.material as MeshStandardMaterial | undefined;
    const hex = rgbToHex(state.color.r, state.color.g, state.color.b);
    if (lensMaterial) {
      lensMaterial.color.set(hex);
      lensMaterial.emissive.set(hex);
      lensMaterial.emissiveIntensity = 0.75 + state.dimmer * 2.6;
    }
    if (irisMaterial) {
      irisMaterial.color.set(hex);
      irisMaterial.emissive.set(hex);
      irisMaterial.emissiveIntensity = state.dimmer * 3.2;
      irisMaterial.opacity = 0.22 + state.dimmer * 0.68;
    }
  });

  return (
    <group>
      <mesh position={[0, 0.03, -0.1]}>
        <boxGeometry args={[0.42, 0.04, 0.28]} />
        <meshStandardMaterial {...fixtureRubber} />
      </mesh>
      {[-0.16, 0.16].map((x) => (
        <mesh key={x} position={[x, 0.025, -0.14]}>
          <cylinderGeometry args={[0.028, 0.032, 0.022, 10]} />
          <meshStandardMaterial {...fixtureRubber} />
        </mesh>
      ))}
      <mesh position={[0, 0.065, -0.22]}>
        <boxGeometry args={[0.34, 0.12, 0.025]} />
        <meshStandardMaterial {...bezelDark} />
      </mesh>
      {[-0.13, 0.13].map((x) => (
        <mesh key={x} position={[x, 0.06, -0.228]}>
          <boxGeometry args={[0.04, 0.036, 0.014]} />
          <meshStandardMaterial color="#3d4a5c" emissive="#1a2838" emissiveIntensity={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[0.1, 0.2, 0.06]} />
        <meshStandardMaterial {...fixtureMetal} />
      </mesh>
      <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.075, 0.014, 10, 24]} />
        <meshStandardMaterial {...fixtureChrome} />
      </mesh>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.19, 0.21, 0.13, 28]} />
        <meshStandardMaterial {...fixtureMatte} />
      </mesh>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.155, 0.155, 0.028, 28]} />
        <meshStandardMaterial color="#2e3540" metalness={0.82} roughness={0.28} />
      </mesh>

      <group ref={panRef} rotation={[0, degreesToRadians(initial.pan), 0]}>
        <mesh position={[-0.19, -0.15, 0]}>
          <boxGeometry args={[0.05, 0.46, 0.1]} />
          <meshStandardMaterial {...fixtureMetal} />
        </mesh>
        <mesh position={[0.19, -0.15, 0]}>
          <boxGeometry args={[0.05, 0.46, 0.1]} />
          <meshStandardMaterial {...fixtureMetal} />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <boxGeometry args={[0.44, 0.06, 0.11]} />
          <meshStandardMaterial {...fixtureMetal} />
        </mesh>
        {[-0.19, 0.19].map((x) => (
          <mesh key={x} position={[x, -0.36, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.038, 0.038, 0.055, 14]} />
            <meshStandardMaterial {...fixtureChrome} />
          </mesh>
        ))}

        <group
          ref={tiltRef}
          position={[0, MOVING_HEAD_TILT_PIVOT_Y, 0]}
          rotation={[degreesToRadians(initial.tilt), 0, 0]}
        >
          {isWash ? (
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry
                args={[
                  metrics.headRadius,
                  metrics.headRadius * 0.88,
                  metrics.headLength,
                  32,
                ]}
              />
              <meshStandardMaterial color="#121018" metalness={0.55} roughness={0.38} />
            </mesh>
          ) : (
            <mesh>
              <boxGeometry
                args={[
                  metrics.headRadius * 2.15,
                  metrics.headRadius * (isSpot ? 1.7 : 1.55),
                  metrics.headLength,
                ]}
              />
              <meshStandardMaterial
                color={isSpot ? "#12141a" : "#0a0d12"}
                metalness={0.62}
                roughness={0.34}
              />
            </mesh>
          )}
          {[0.08, 0.22, 0.36].map((z) => (
            <mesh
              key={z}
              position={[0, metrics.headRadius * (isWash ? 0.7 : 0.82), z - 0.15]}
            >
              <boxGeometry args={[metrics.headRadius * 1.65, 0.01, 0.014]} />
              <meshStandardMaterial color="#2a3038" metalness={0.5} roughness={0.45} />
            </mesh>
          ))}
          <mesh position={[0, 0, -metrics.headLength * 0.54]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[metrics.headRadius * 0.65, metrics.headRadius * 0.72, 0.055, 18]} />
            <meshStandardMaterial {...bezelDark} />
          </mesh>
          <mesh position={[0, 0, metrics.headLength * 0.48]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry
              args={[metrics.lensRadius + 0.028, metrics.lensRadius + 0.042, 0.085, 28]}
            />
            <meshStandardMaterial color="#181c22" metalness={0.78} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0, metrics.headLength * 0.52]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[metrics.lensRadius + 0.02, 0.008, 10, 28]} />
            <meshStandardMaterial {...fixtureChrome} />
          </mesh>
          <mesh
            ref={lensRef}
            position={[0, 0, metrics.headLength * 0.56]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[metrics.lensRadius, metrics.lensRadius * 0.9, 0.032, 28]} />
            <meshStandardMaterial {...lensMat} />
          </mesh>
          <mesh
            ref={irisGlowRef}
            position={[0, 0, metrics.headLength * 0.58]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[metrics.lensRadius * 1.45, 32]} />
            <meshStandardMaterial
              {...lensMat}
              transparent
              opacity={0.25}
              depthWrite={false}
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
              radius={metrics.lensRadius * 1.25}
              strength={fixture.type === "moving-head-beam" ? 1.35 : 1.05}
            />
            <FixtureAccentLight fixture={fixture} />
          </group>
        </group>
      </group>
    </group>
  );
}