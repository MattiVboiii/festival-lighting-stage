"use client";

import { usePlaybackStore } from "@/state/playbackStore";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const LED_UPDATE_SECONDS = 1 / 24;

function createLedCanvas(columns: number, rows: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = columns * 8;
  canvas.height = rows * 8;
  return canvas;
}

function paintLedFrame(
  canvas: HTMLCanvasElement,
  columns: number,
  rows: number,
  hueShift: number,
  timeSeconds: number,
  energy: number,
): { r: number; g: number; b: number } {
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Unable to create LED canvas context.");
  }

  context.fillStyle = "#02060c";
  context.fillRect(0, 0, canvas.width, canvas.height);

  let r = 0;
  let g = 0;
  let b = 0;
  const pulse = 0.55 + energy * 0.45;

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const wave =
        Math.sin(x * 0.21 + timeSeconds * 2.4) * 0.5 +
        Math.cos(y * 0.18 - timeSeconds * 1.7) * 0.5;
      const chase = Math.sin((x + y) * 0.35 - timeSeconds * 3.1);
      const hue = 188 + wave * 78 + hueShift + chase * 18;
      const light = (38 + ((x * 13 + y * 7) % 18) + chase * 10) * pulse;
      context.fillStyle = `hsl(${hue} 92% ${Math.max(18, light)}%)`;
      context.fillRect(x * 8 + 1, y * 8 + 1, 6, 6);
      r += 0.35 + wave * 0.2;
      g += 0.55 + chase * 0.15;
      b += 0.85;
    }
  }

  const count = Math.max(1, columns * rows);
  return { r: r / count, g: g / count, b: b / count };
}

interface LedScreenProps {
  width: number;
  height: number;
  hueShift?: number;
}

export function LedScreen({ width, height, hueShift = 0 }: LedScreenProps) {
  const columns = Math.max(12, Math.round(width * 4));
  const rows = Math.max(8, Math.round(height * 4));
  const canvas = useMemo(() => createLedCanvas(columns, rows), [columns, rows]);
  const texture = useMemo(() => {
    const next = new THREE.CanvasTexture(canvas);
    next.colorSpace = THREE.SRGBColorSpace;
    next.magFilter = THREE.NearestFilter;
    next.minFilter = THREE.NearestFilter;
    next.needsUpdate = true;
    return next;
  }, [canvas]);
  const textureRef = useRef(texture);
  const fillRef = useRef<THREE.PointLight>(null);
  const lastPaintRef = useRef(-LED_UPDATE_SECONDS);

  useEffect(() => {
    textureRef.current = texture;
  }, [texture]);

  useFrame(({ clock }) => {
    const playback = usePlaybackStore.getState();
    const timeSeconds =
      playback.status === "playing" || playback.status === "paused"
        ? playback.currentTime
        : clock.elapsedTime;
    if (timeSeconds - lastPaintRef.current < LED_UPDATE_SECONDS) {
      return;
    }
    lastPaintRef.current = timeSeconds;
    const energy = 0.45 + 0.35 * Math.sin(timeSeconds * 2.2);
    const average = paintLedFrame(
      canvas,
      columns,
      rows,
      hueShift,
      timeSeconds,
      energy,
    );
    textureRef.current.needsUpdate = true;
    const fill = fillRef.current;
    if (fill) {
      fill.color.setRGB(average.r, average.g, average.b);
      fill.intensity = 18 + energy * 16;
    }
  });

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
      <pointLight
        ref={fillRef}
        position={[0, 0, -1.6]}
        intensity={22}
        distance={Math.max(width, height) * 2.4}
        decay={1.6}
        color="#7ad7ff"
      />
    </group>
  );
}
