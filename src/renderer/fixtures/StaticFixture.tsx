"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, MeshStandardMaterial } from "three";
import { rgbToHex } from "@/renderer/coords";
import { BeamCone } from "@/renderer/fixtures/BeamCone";
import type { Fixture, FixtureProfile, FixtureState } from "@/lighting/types";
import { getLiveFixtureState } from "@/state/playbackStore";

interface StaticFixtureProps {
  fixture: Fixture;
  profile: FixtureProfile;
  showBeam: boolean;
}

function resolveState(fixture: Fixture): FixtureState {
  return getLiveFixtureState(fixture.id) ?? fixture.state;
}

export function StaticFixture({ fixture, profile, showBeam }: StaticFixtureProps) {
  const groupRef = useRef<Group>(null);
  const initial = resolveState(fixture);
  const color = rgbToHex(initial.color.r, initial.color.g, initial.color.b);

  useFrame(() => {
    const state = resolveState(fixture);
    const nextColor = rgbToHex(state.color.r, state.color.g, state.color.b);
    const intensity = 0.25 + state.dimmer * 1.6;
    groupRef.current?.traverse((object) => {
      const material = (object as { material?: MeshStandardMaterial }).material;
      if (!material || !("emissive" in material)) {
        return;
      }
      if (material.emissiveIntensity === undefined) {
        return;
      }
      if (material.emissive.getHex() === 0 && material.color.getHex() === 0x1b1e24) {
        return;
      }
      if (material.toneMapped === false) {
        material.color.set(nextColor);
        material.emissive.set(nextColor);
        material.emissiveIntensity = fixture.type === "strobe" ? intensity + 0.4 : intensity;
      }
    });
  });

  if (fixture.type === "led-bar") {
    return (
      <group ref={groupRef}>
        <mesh>
          <boxGeometry args={[1.15, 0.12, 0.14]} />
          <meshStandardMaterial color="#1b1e24" metalness={0.5} roughness={0.4} />
        </mesh>
        {Array.from({ length: 8 }, (_, index) => (
          <mesh key={index} position={[-0.48 + index * 0.137, 0, 0.08]}>
            <boxGeometry args={[0.1, 0.07, 0.03]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.25 + initial.dimmer * 1.6}
              toneMapped={false}
            />
          </mesh>
        ))}
        {showBeam ? (
          <group position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <BeamCone type={fixture.type} fixtureId={fixture.id} fallbackState={fixture.state} beamAngle={profile.beamAngle} />
          </group>
        ) : null}
      </group>
    );
  }

  if (fixture.type === "blinder") {
    return (
      <group ref={groupRef}>
        <mesh>
          <boxGeometry args={[0.72, 0.42, 0.16]} />
          <meshStandardMaterial color="#1a1c20" metalness={0.45} roughness={0.42} />
        </mesh>
        {[
          [-0.16, 0.09],
          [0.16, 0.09],
          [-0.16, -0.09],
          [0.16, -0.09],
        ].map(([x, y]) => (
          <mesh key={`${x}-${y}`} position={[x, y, 0.1]}>
            <circleGeometry args={[0.09, 16]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.25 + initial.dimmer * 1.6}
              toneMapped={false}
            />
          </mesh>
        ))}
        {showBeam ? (
          <group position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <BeamCone type={fixture.type} fixtureId={fixture.id} fallbackState={fixture.state} beamAngle={profile.beamAngle} />
          </group>
        ) : null}
      </group>
    );
  }

  return (
    <group ref={groupRef}>
      <mesh>
        <boxGeometry args={[0.55, 0.28, 0.18]} />
        <meshStandardMaterial color="#d8dbe0" metalness={0.35} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.1]}>
        <planeGeometry args={[0.46, 0.2]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.25 + initial.dimmer * 1.6 + 0.4}
          toneMapped={false}
        />
      </mesh>
      {showBeam ? (
        <group position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
          <BeamCone type={fixture.type} fixtureId={fixture.id} fallbackState={fixture.state} beamAngle={profile.beamAngle} />
        </group>
      ) : null}
    </group>
  );
}
