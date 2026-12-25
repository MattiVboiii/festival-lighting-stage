"use client";

import type { Fixture, FixtureProfile, FixtureState } from "@/lighting/types";
import { rgbToHex } from "@/renderer/coords";
import { FixtureAccentLight } from "@/renderer/fixtures/FixtureAccentLight";
import { getLiveFixtureState } from "@/state/playbackStore";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, MeshStandardMaterial, PointLight } from "three";

interface StaticFixtureProps {
  fixture: Fixture;
  profile: FixtureProfile;
  showBeam: boolean;
}

function resolveState(fixture: Fixture): FixtureState {
  return getLiveFixtureState(fixture.id) ?? fixture.state;
}

const housing = {
  color: "#14181e",
  metalness: 0.72,
  roughness: 0.32,
};

export function StaticFixture({ fixture, showBeam }: StaticFixtureProps) {
  const groupRef = useRef<Group>(null);
  const initial = resolveState(fixture);
  const color = rgbToHex(initial.color.r, initial.color.g, initial.color.b);

  useFrame(() => {
    const state = resolveState(fixture);
    const nextColor = rgbToHex(state.color.r, state.color.g, state.color.b);
    const intensity = 0.4 + state.dimmer * 2.6;
    groupRef.current?.traverse((object) => {
      const material = (object as { material?: MeshStandardMaterial }).material;
      if (!material || !("emissive" in material)) {
        return;
      }
      if (material.emissiveIntensity === undefined) {
        return;
      }
      if (material.toneMapped === false) {
        material.color.set(nextColor);
        material.emissive.set(nextColor);
        material.emissiveIntensity =
          fixture.type === "strobe" ? intensity + 0.55 : intensity;
      }
      const light = object as PointLight;
      if (light.isLight && fixture.type === "led-strip") {
        light.color.set(nextColor);
        light.intensity = 3 + state.dimmer * 9;
      }
    });
  });

  if (fixture.type === "led-strip") {
    return (
      <group ref={groupRef}>
        <mesh>
          <boxGeometry args={[5.15, 0.08, 0.12]} />
          <meshStandardMaterial {...housing} />
        </mesh>
        <mesh position={[0, -0.05, 0]}>
          <boxGeometry args={[5.05, 0.025, 0.08]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.35 + initial.dimmer * 2.4}
            toneMapped={false}
          />
        </mesh>
        {Array.from({ length: 24 }, (_, index) => (
          <mesh key={index} position={[-2.3 + index * 0.2, -0.055, 0]}>
            <boxGeometry args={[0.12, 0.02, 0.06]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.28 + initial.dimmer * 2.1}
              toneMapped={false}
            />
          </mesh>
        ))}
        <pointLight
          position={[0, -0.2, 0]}
          color={color}
          intensity={4 + initial.dimmer * 8}
          distance={9}
          decay={1.7}
        />
      </group>
    );
  }

  if (fixture.type === "led-bar") {
    return (
      <group ref={groupRef}>
        <mesh>
          <boxGeometry args={[1.22, 0.13, 0.16]} />
          <meshStandardMaterial {...housing} />
        </mesh>
        <mesh position={[0, 0.075, 0]}>
          <boxGeometry args={[1.18, 0.02, 0.12]} />
          <meshStandardMaterial
            color="#2a313a"
            metalness={0.65}
            roughness={0.35}
          />
        </mesh>
        {[-0.62, 0.62].map((x) => (
          <mesh key={x} position={[x, 0, 0]}>
            <boxGeometry args={[0.05, 0.15, 0.18]} />
            <meshStandardMaterial
              color="#0d1014"
              metalness={0.5}
              roughness={0.4}
            />
          </mesh>
        ))}
        <mesh position={[0, 0, 0.085]}>
          <boxGeometry args={[1.08, 0.075, 0.028]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.28 + initial.dimmer * 2.1}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0, 0.1]}>
          <planeGeometry args={[1.08, 0.09]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.2 + initial.dimmer * 1.4}
            transparent
            opacity={0.35}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        {showBeam ? (
          <group position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <FixtureAccentLight fixture={fixture} />
          </group>
        ) : null}
      </group>
    );
  }

  if (fixture.type === "blinder") {
    return (
      <group ref={groupRef}>
        <mesh position={[0, -0.26, 0]}>
          <boxGeometry args={[0.5, 0.04, 0.14]} />
          <meshStandardMaterial
            color="#2e333b"
            metalness={0.78}
            roughness={0.3}
          />
        </mesh>
        <mesh>
          <boxGeometry args={[0.78, 0.46, 0.18]} />
          <meshStandardMaterial {...housing} />
        </mesh>
        <mesh position={[0, 0, -0.1]}>
          <boxGeometry args={[0.7, 0.4, 0.04]} />
          <meshStandardMaterial
            color="#2a2418"
            metalness={0.55}
            roughness={0.4}
          />
        </mesh>
        {[
          [-0.17, 0.1],
          [0.17, 0.1],
          [-0.17, -0.1],
          [0.17, -0.1],
        ].map(([x, y]) => (
          <group key={`${x}-${y}`} position={[x, y, 0.08]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.1, 0.07, 0.08, 16]} />
              <meshStandardMaterial
                color="#3a3324"
                metalness={0.7}
                roughness={0.28}
              />
            </mesh>
            <mesh position={[0, 0, 0.045]}>
              <circleGeometry args={[0.078, 20]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={0.28 + initial.dimmer * 2.1}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}
        {showBeam ? (
          <group position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <FixtureAccentLight fixture={fixture} />
          </group>
        ) : null}
      </group>
    );
  }

  return (
    <group ref={groupRef}>
      <mesh position={[0, -0.2, 0]}>
        <boxGeometry args={[0.72, 0.05, 0.12]} />
        <meshStandardMaterial
          color="#3a414a"
          metalness={0.75}
          roughness={0.3}
        />
      </mesh>
      <mesh>
        <boxGeometry args={[0.6, 0.3, 0.2]} />
        <meshStandardMaterial
          color="#cfd3d8"
          metalness={0.48}
          roughness={0.32}
        />
      </mesh>
      <mesh position={[0, 0, -0.11]}>
        <boxGeometry args={[0.52, 0.24, 0.04]} />
        <meshStandardMaterial color="#8d939c" metalness={0.6} roughness={0.3} />
      </mesh>
      {Array.from({ length: 7 }, (_, index) => -0.24 + index * 0.08).map((x) => (
        <group key={x} position={[x, 0, 0.1]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.028, 0.034, 0.2, 10]} />
            <meshStandardMaterial
              color="#b8bec6"
              metalness={0.35}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 0.16, 10]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.28 + initial.dimmer * 2.1 + 0.55}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0, 0.12]}>
        <planeGeometry args={[0.5, 0.22]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.28 + initial.dimmer * 2.1 + 0.55}
          transparent
          opacity={0.45}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {showBeam ? (
        <group position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
          <FixtureAccentLight fixture={fixture} />
        </group>
      ) : null}
    </group>
  );
}
