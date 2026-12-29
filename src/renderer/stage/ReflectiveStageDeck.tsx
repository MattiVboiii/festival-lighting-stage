"use client";

import { MeshReflectorMaterial } from "@react-three/drei";
import { useMemo } from "react";

interface ReflectiveStageDeckProps {
  size: number;
  y?: number;
  indoor: boolean;
}

export function ReflectiveStageDeck({
  size,
  y = 0.125,
  indoor,
}: ReflectiveStageDeckProps) {
  const deckSize = useMemo(() => Math.min(size, indoor ? 52 : 44), [indoor, size]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 4]} receiveShadow>
      <planeGeometry args={[deckSize, deckSize * 0.62]} />
      <MeshReflectorMaterial
        blur={[280, 72]}
        resolution={1024}
        mixBlur={0.92}
        mixStrength={indoor ? 0.95 : 0.75}
        roughness={indoor ? 0.22 : 0.32}
        depthScale={1.25}
        minDepthThreshold={0.35}
        maxDepthThreshold={1.3}
        color={indoor ? "#050608" : "#06080c"}
        metalness={0.62}
        mirror={indoor ? 0.48 : 0.38}
        distortion={0.12}
        reflectorOffset={0.02}
      />
    </mesh>
  );
}