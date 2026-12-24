"use client";

import type { Fixture, FixtureState } from "@/lighting/types";
import { getLiveFixtureState } from "@/state/playbackStore";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Object3D, SpotLight } from "three";

interface FixtureAccentLightProps {
  fixture: Fixture;
}

function resolveState(fixture: Fixture): FixtureState {
  return getLiveFixtureState(fixture.id) ?? fixture.state;
}

function lightProfile(type: Fixture["type"]): {
  intensity: number;
  angle: number;
  distance: number;
  penumbra: number;
} | null {
  switch (type) {
    case "moving-head-wash":
      return { intensity: 16, angle: 0.58, distance: 26, penumbra: 0.78 };
    case "moving-head-spot":
      return { intensity: 18, angle: 0.26, distance: 30, penumbra: 0.48 };
    default:
      return null;
  }
}

export function FixtureAccentLight({ fixture }: FixtureAccentLightProps) {
  const profile = lightProfile(fixture.type);
  const lightRef = useRef<SpotLight>(null);
  const targetRef = useRef<Object3D>(null);

  useFrame(() => {
    const light = lightRef.current;
    const target = targetRef.current;
    if (!light || !target || !profile) {
      return;
    }
    light.target = target;
    const state = resolveState(fixture);
    light.intensity = state.dimmer * profile.intensity;
    light.color.setRGB(state.color.r, state.color.g, state.color.b);
    light.angle = profile.angle * (0.72 + state.zoom * 0.5);
  });

  if (!profile) {
    return null;
  }

  return (
    <group>
      <spotLight
        ref={lightRef}
        position={[0, 0, 0]}
        intensity={0}
        distance={profile.distance}
        decay={1.35}
        penumbra={profile.penumbra}
        angle={profile.angle}
        castShadow={false}
      />
      <object3D ref={targetRef} position={[0, 8, 0]} />
    </group>
  );
}
