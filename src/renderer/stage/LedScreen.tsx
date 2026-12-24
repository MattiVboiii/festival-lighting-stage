"use client";

import { useMemo } from "react";
import * as THREE from "three";

function createLedTexture(
  columns: number,
  rows: number,
  hueShift: number,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = columns * 8;
  canvas.height = rows * 8;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Unable to create LED canvas context.");
  }

  context.fillStyle = "#041018";
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const wave =
        Math.sin((x + hueShift) * 0.18) * 0.5 + Math.cos(y * 0.22) * 0.5;
      const hue = 190 + wave * 70 + hueShift;
      const light = 48 + ((x * 13 + y * 7) % 18);
      context.fillStyle = `hsl(${hue} 90% ${light}%)`;
      context.fillRect(x * 8 + 1, y * 8 + 1, 6, 6);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

interface LedScreenProps {
  width: number;
  height: number;
  hueShift?: number;
}

export function LedScreen({ width, height, hueShift = 0 }: LedScreenProps) {
  const texture = useMemo(
    () =>
      createLedTexture(
        Math.max(12, Math.round(width * 4)),
        Math.max(8, Math.round(height * 4)),
        hueShift,
      ),
    [width, height, hueShift],
  );

  return (
    <group>
      <mesh position={[0, 0, 0.08]}>
        <boxGeometry args={[width + 0.28, height + 0.28, 0.18]} />
        <meshStandardMaterial
          color="#1a1d22"
          metalness={0.55}
          roughness={0.4}
        />
      </mesh>
      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          map={texture}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}
