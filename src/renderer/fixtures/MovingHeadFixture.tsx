"use client";

import { degreesToRadians } from "@/core/math";
import { rgbToHex } from "@/renderer/coords";
import { BeamCone } from "@/renderer/fixtures/BeamCone";
import type { Fixture, FixtureProfile } from "@/lighting/types";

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

export function MovingHeadFixture({ fixture, profile, showBeam }: MovingHeadFixtureProps) {
  const pan = degreesToRadians(fixture.state.pan);
  const tilt = degreesToRadians(fixture.state.tilt);
  const lensColor = rgbToHex(
    fixture.state.color.r,
    fixture.state.color.g,
    fixture.state.color.b,
  );
  const headSize = fixture.type === "moving-head-wash" ? 0.34 : fixture.type === "moving-head-spot" ? 0.28 : 0.24;

  return (
    <group>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.16, 0.18, 0.16, 16]} />
        <meshStandardMaterial {...housing} />
      </mesh>
      <group rotation={[0, pan, 0]}>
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
        <group position={[0, -0.28, 0]} rotation={[tilt, 0, 0]}>
          <mesh>
            <boxGeometry args={[headSize, headSize, headSize * 1.35]} />
            <meshStandardMaterial
              color={fixture.type === "moving-head-wash" ? "#24202a" : "#17191e"}
              metalness={0.55}
              roughness={0.34}
            />
          </mesh>
          <mesh position={[0, 0, headSize * 0.72]} rotation={[Math.PI / 2, 0, 0]}>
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
              emissiveIntensity={0.4 + fixture.state.dimmer * 1.4}
              toneMapped={false}
            />
          </mesh>
          {showBeam ? (
            <group position={[0, 0, headSize * 0.78]}>
              <BeamCone type={fixture.type} state={fixture.state} beamAngle={profile.beamAngle} />
            </group>
          ) : null}
        </group>
      </group>
    </group>
  );
}
