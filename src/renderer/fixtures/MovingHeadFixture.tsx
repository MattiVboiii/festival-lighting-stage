"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, Mesh, MeshStandardMaterial } from "three";
import { degreesToRadians } from "@/core/math";
import { rgbToHex } from "@/renderer/coords";
import { BeamCone } from "@/renderer/fixtures/BeamCone";
import type { Fixture, FixtureProfile, FixtureState } from "@/lighting/types";
import { getLiveFixtureState } from "@/state/playbackStore";

const housing = {
  color: "#1a1d22",
  metalness: 0.65,
  roughness: 0.38,
};

interface MovingHeadFixtureProps {
  fixture: Fixture;
  profile: FixtureProfile;
  showBeam: boolean;
}

function resolveState(fixture: Fixture): FixtureState {
  return getLiveFixtureState(fixture.id) ?? fixture.state;
}

export function MovingHeadFixture({ fixture, profile, showBeam }: MovingHeadFixtureProps) {
  const panRef = useRef<Group>(null);
  const tiltRef = useRef<Group>(null);
  const lensRef = useRef<Mesh>(null);
  const headSize = fixture.type === "moving-head-wash" ? 0.34 : fixture.type === "moving-head-spot" ? 0.28 : 0.24;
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
    const material = lensRef.current?.material as MeshStandardMaterial | undefined;
    if (material) {
      const color = rgbToHex(state.color.r, state.color.g, state.color.b);
      material.color.set(color);
      material.emissive.set(color);
      material.emissiveIntensity = 0.4 + state.dimmer * 1.4;
    }
  });

  return (
    <group>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.16, 0.18, 0.16, 16]} />
        <meshStandardMaterial {...housing} />
      </mesh>
      <group ref={panRef} rotation={[0, degreesToRadians(initial.pan), 0]}>
        <mesh position={[-0.16, -0.12, 0]}>
          <boxGeometry args={[0.05, 0.38, 0.08]} />
          <meshStandardMaterial {...housing} />
        </mesh>
        <mesh position={[0.16, -0.12, 0]}>
          <boxGeometry args={[0.05, 0.38, 0.08]} />
          <meshStandardMaterial {...housing} />
        </mesh>
        <mesh position={[0, 0.06, 0]}>
          <boxGeometry args={[0.36, 0.06, 0.08]} />
          <meshStandardMaterial {...housing} />
        </mesh>
        <group ref={tiltRef} position={[0, -0.28, 0]} rotation={[degreesToRadians(initial.tilt), 0, 0]}>
          <mesh>
            <boxGeometry args={[headSize, headSize, headSize * 1.35]} />
            <meshStandardMaterial
              color={fixture.type === "moving-head-wash" ? "#24202a" : "#17191e"}
              metalness={0.55}
              roughness={0.34}
            />
          </mesh>
          <mesh ref={lensRef} position={[0, 0, headSize * 0.72]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry
              args={[
                fixture.type === "moving-head-wash" ? 0.14 : 0.09,
                fixture.type === "moving-head-beam" ? 0.07 : 0.1,
                0.08,
                16,
              ]}
            />
            <meshStandardMaterial
              color={lensColor}
              emissive={lensColor}
              emissiveIntensity={0.4 + initial.dimmer * 1.4}
              toneMapped={false}
            />
          </mesh>
          {showBeam ? (
            <group position={[0, 0, headSize * 0.78]}>
              <BeamCone type={fixture.type} fixtureId={fixture.id} fallbackState={fixture.state} beamAngle={profile.beamAngle} />
            </group>
          ) : null}
        </group>
      </group>
    </group>
  );
}
