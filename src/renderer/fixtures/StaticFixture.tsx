"use client";

import {
  BLINDER_DEPTH,
  BLINDER_HEIGHT,
  BLINDER_WIDTH,
  LED_BAR_LENGTH,
  LED_STRIP_LENGTH,
} from "@/lighting/fixtureScale";
import type { Fixture, FixtureProfile, FixtureState } from "@/lighting/types";
import { rgbToHex } from "@/renderer/coords";
import { BeamCone } from "@/renderer/fixtures/BeamCone";
import { FixtureAccentLight } from "@/renderer/fixtures/FixtureAccentLight";
import {
  emissiveLens,
  fixtureChrome,
  fixtureMatte,
  fixtureMetal,
} from "@/renderer/fixtures/hardware/materials";
import { LensGlowSprite } from "@/renderer/fixtures/LensGlowSprite";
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

const BLINDER_CELLS: Array<[number, number]> = [
  [-0.32, 0.22],
  [0.32, 0.22],
  [-0.32, -0.22],
  [0.32, -0.22],
];

export function StaticFixture({ fixture, profile, showBeam }: StaticFixtureProps) {
  const groupRef = useRef<Group>(null);
  const initial = resolveState(fixture);
  const color = rgbToHex(initial.color.r, initial.color.g, initial.color.b);

  useFrame(() => {
    const state = resolveState(fixture);
    const nextColor = rgbToHex(state.color.r, state.color.g, state.color.b);
    const intensity = 0.9 + state.dimmer * 4.5;
    groupRef.current?.traverse((object) => {
      const material = (object as { material?: MeshStandardMaterial }).material;
      if (!material || material.emissiveIntensity === undefined) {
        return;
      }
      if (material.toneMapped === false) {
        material.color.set(nextColor);
        material.emissive.set(nextColor);
        material.emissiveIntensity =
          fixture.type === "strobe" ? intensity + 1.2 : intensity;
      }
      const light = object as PointLight;
      if (light.isLight && fixture.type === "led-strip") {
        light.color.set(nextColor);
        light.intensity = 8 + state.dimmer * 18;
      }
    });
  });

  if (fixture.type === "led-strip") {
    const segmentCount = 28;
    const step = (LED_STRIP_LENGTH - 0.2) / segmentCount;
    return (
      <group ref={groupRef}>
        <mesh>
          <boxGeometry args={[LED_STRIP_LENGTH, 0.15, 0.2]} />
          <meshStandardMaterial {...fixtureMatte} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[LED_STRIP_LENGTH - 0.08, 0.028, 0.14]} />
          <meshStandardMaterial {...fixtureMetal} />
        </mesh>
        {Array.from({ length: segmentCount }, (_, index) => (
          <mesh key={index} position={[-LED_STRIP_LENGTH / 2 + 0.12 + index * step, -0.045, 0.05]}>
            <boxGeometry args={[step * 0.82, 0.03, 0.08]} />
            <meshStandardMaterial
              {...emissiveLens(color, initial.dimmer, 0.9)}
            />
          </mesh>
        ))}
        <pointLight
          position={[0, -0.26, 0]}
          color={color}
          intensity={10 + initial.dimmer * 16}
          distance={18}
          decay={1.4}
        />
      </group>
    );
  }

  if (fixture.type === "led-bar") {
    const segments = 12;
    return (
      <group ref={groupRef}>
        <mesh>
          <boxGeometry args={[LED_BAR_LENGTH, 0.14, 0.18]} />
          <meshStandardMaterial {...fixtureMatte} />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <boxGeometry args={[LED_BAR_LENGTH - 0.06, 0.022, 0.14]} />
          <meshStandardMaterial {...fixtureMetal} />
        </mesh>
        {Array.from({ length: segments }, (_, index) => {
          const x = -0.56 + (index / (segments - 1)) * 1.12;
          return (
            <mesh key={index} position={[x, 0.02, 0.095]}>
              <boxGeometry args={[0.07, 0.065, 0.02]} />
              <meshStandardMaterial {...emissiveLens(color, initial.dimmer, 0.75)} />
            </mesh>
          );
        })}
        {showBeam ? (
          <group position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <BeamCone
              type={fixture.type}
              fixtureId={fixture.id}
              fallbackState={fixture.state}
              beamAngle={profile.beamAngle}
            />
            <FixtureAccentLight fixture={fixture} />
          </group>
        ) : null}
      </group>
    );
  }

  if (fixture.type === "blinder") {
    return (
      <group ref={groupRef}>
        <mesh position={[0, -BLINDER_HEIGHT / 2 - 0.045, 0]}>
          <boxGeometry args={[0.82, 0.055, 0.18]} />
          <meshStandardMaterial {...fixtureMetal} />
        </mesh>
        <mesh>
          <boxGeometry args={[BLINDER_WIDTH, BLINDER_HEIGHT, BLINDER_DEPTH]} />
          <meshStandardMaterial {...fixtureMatte} />
        </mesh>
        <mesh position={[0, 0, -BLINDER_DEPTH / 2 - 0.012]}>
          <boxGeometry args={[BLINDER_WIDTH - 0.08, BLINDER_HEIGHT - 0.06, 0.045]} />
          <meshStandardMaterial color="#1a1510" metalness={0.62} roughness={0.42} />
        </mesh>
        {BLINDER_CELLS.map(([x, y]) => (
          <group key={`${x}-${y}`} position={[x, y, BLINDER_DEPTH / 2 - 0.01]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.165, 0.13, 0.11, 20]} />
              <meshStandardMaterial color="#2e2820" metalness={0.72} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.135, 0.008, 8, 24]} />
              <meshStandardMaterial {...fixtureChrome} />
            </mesh>
            <mesh position={[0, 0, 0.062]}>
              <circleGeometry args={[0.125, 28]} />
              <meshStandardMaterial {...emissiveLens(color, initial.dimmer, 1.35)} />
            </mesh>
          </group>
        ))}
        {showBeam ? (
          <group position={[0, 0, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
            <BeamCone
              type={fixture.type}
              fixtureId={fixture.id}
              fallbackState={fixture.state}
              beamAngle={profile.beamAngle}
            />
            <LensGlowSprite
              fixtureId={fixture.id}
              fallbackState={fixture.state}
              radius={0.28}
              strength={3.2}
            />
            <FixtureAccentLight fixture={fixture} />
          </group>
        ) : null}
      </group>
    );
  }

  return (
    <group ref={groupRef}>
      <mesh position={[0, -0.22, 0]}>
        <boxGeometry args={[0.78, 0.055, 0.14]} />
        <meshStandardMaterial {...fixtureMetal} />
      </mesh>
      <mesh>
        <boxGeometry args={[0.64, 0.32, 0.22]} />
        <meshStandardMaterial color="#b8bec6" metalness={0.58} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, -0.12]}>
        <boxGeometry args={[0.56, 0.26, 0.045]} />
        <meshStandardMaterial color="#8a919a" metalness={0.65} roughness={0.28} />
      </mesh>
      {Array.from({ length: 8 }, (_, index) => -0.28 + index * 0.08).map((x) => (
        <group key={x} position={[x, 0, 0.11]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.03, 0.036, 0.22, 12]} />
            <meshStandardMaterial {...fixtureChrome} />
          </mesh>
          <mesh position={[0, 0, 0.13]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.024, 0.024, 0.14, 12]} />
            <meshStandardMaterial {...emissiveLens(color, initial.dimmer, 1.25)} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0, 0.14]}>
        <planeGeometry args={[0.54, 0.24]} />
        <meshStandardMaterial
          {...emissiveLens(color, initial.dimmer, 0.9)}
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>
      {showBeam ? (
        <group position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
          <BeamCone
            type={fixture.type}
            fixtureId={fixture.id}
            fallbackState={fixture.state}
            beamAngle={profile.beamAngle}
          />
          <FixtureAccentLight fixture={fixture} />
        </group>
      ) : null}
    </group>
  );
}