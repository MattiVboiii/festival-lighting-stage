"use client";

import {
  atmosphereFogColor,
  atmosphereFogDensity,
  updateStageAtmosphere,
} from "@/renderer/scene/stageAtmosphere";
import { useFrame } from "@react-three/fiber";

interface StageAtmosphereProps {
  indoor: boolean;
}

export function StageAtmosphere({ indoor }: StageAtmosphereProps) {
  useFrame(({ clock }) => {
    updateStageAtmosphere(clock.elapsedTime, indoor);
  });

  return (
    <fogExp2
      attach="fog"
      args={[atmosphereFogColor(indoor), atmosphereFogDensity(indoor)]}
    />
  );
}