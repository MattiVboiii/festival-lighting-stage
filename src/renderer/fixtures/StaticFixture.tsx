"use client";

import { rgbToHex } from "@/renderer/coords";
import { BeamCone } from "@/renderer/fixtures/BeamCone";
import type { Fixture, FixtureProfile } from "@/lighting/types";

interface StaticFixtureProps {
  fixture: Fixture;
  profile: FixtureProfile;
  showBeam: boolean;
}

export function StaticFixture({ fixture, profile, showBeam }: StaticFixtureProps) {
  const color = rgbToHex(
    fixture.state.color.r,
    fixture.state.color.g,
    fixture.state.color.b,
  );
  const intensity = 0.25 + fixture.state.dimmer * 1.6;

  if (fixture.type === "led-bar") {
    return (
      <group>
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
              emissiveIntensity={intensity}
              toneMapped={false}
            />
          </mesh>
        ))}
        {showBeam ? (
          <group position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <BeamCone type={fixture.type} state={fixture.state} beamAngle={profile.beamAngle} />
          </group>
        ) : null}
      </group>
    );
  }

  if (fixture.type === "blinder") {
    return (
      <group>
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
              emissiveIntensity={intensity}
              toneMapped={false}
            />
          </mesh>
        ))}
        {showBeam ? (
          <group position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <BeamCone type={fixture.type} state={fixture.state} beamAngle={profile.beamAngle} />
          </group>
        ) : null}
      </group>
    );
  }

  return (
    <group>
      <mesh>
        <boxGeometry args={[0.55, 0.28, 0.18]} />
        <meshStandardMaterial color="#d8dbe0" metalness={0.35} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.1]}>
        <planeGeometry args={[0.46, 0.2]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={intensity + 0.4}
          toneMapped={false}
        />
      </mesh>
      {showBeam ? (
        <group position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
          <BeamCone type={fixture.type} state={fixture.state} beamAngle={profile.beamAngle} />
        </group>
      ) : null}
    </group>
  );
}
