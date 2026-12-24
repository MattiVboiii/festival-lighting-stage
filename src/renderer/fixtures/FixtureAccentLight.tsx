"use client";

import { getProfileById } from "@/lighting/profiles";
import type { Fixture, FixtureState } from "@/lighting/types";
import { beamHalfAngle, beamRange } from "@/renderer/fixtures/BeamCone";
import { getLiveFixtureState } from "@/state/playbackStore";
import { useProjectStore } from "@/state/projectStore";
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import type { Object3D, SpotLight } from "three";

interface FixtureAccentLightProps {
  fixture: Fixture;
}

function resolveState(fixture: Fixture): FixtureState {
  return getLiveFixtureState(fixture.id) ?? fixture.state;
}

function lightProfile(type: Fixture["type"]): {
  intensity: number;
  penumbra: number;
} | null {
  switch (type) {
    case "moving-head-beam":
      return { intensity: 52, penumbra: 0.52 };
    case "moving-head-wash":
      return { intensity: 60, penumbra: 0.82 };
    case "moving-head-spot":
      return { intensity: 56, penumbra: 0.6 };
    case "led-bar":
      return { intensity: 22, penumbra: 0.86 };
    case "blinder":
      return { intensity: 36, penumbra: 0.74 };
    case "strobe":
      return { intensity: 30, penumbra: 0.66 };
    default:
      return null;
  }
}

export function FixtureAccentLight({ fixture }: FixtureAccentLightProps) {
  const profile = lightProfile(fixture.type);
  const lightRef = useRef<SpotLight>(null);
  const targetRef = useRef<Object3D>(null);
  const fixtureProfile = useProjectStore((state) =>
    state.project?.profiles.find((entry) => entry.id === fixture.profileId),
  );
  const beamAngle =
    fixtureProfile?.beamAngle ??
    getProfileById([], fixture.profileId)?.beamAngle ??
    16;
  const distance = beamRange(fixture.type);

  useLayoutEffect(() => {
    const light = lightRef.current;
    const target = targetRef.current;
    if (!light || !target) {
      return;
    }
    light.target = target;
    target.updateMatrixWorld();
  }, []);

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
    light.angle = Math.min(
      Math.PI / 2 - 0.02,
      beamHalfAngle(beamAngle) * (0.82 + state.zoom * 0.4),
    );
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
        distance={distance}
        decay={2}
        penumbra={profile.penumbra}
        angle={beamHalfAngle(beamAngle)}
        castShadow={false}
      />
      <object3D ref={targetRef} position={[0, 24, 0]} />
    </group>
  );
}
