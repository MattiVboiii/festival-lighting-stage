"use client";

import { useEffect, useRef } from "react";
import type { Group } from "three";
import { registerSceneObject } from "@/renderer/objectRegistry";
import { LedScreen } from "@/renderer/stage/LedScreen";
import { TrussMesh } from "@/renderer/stage/TrussMesh";
import { toEulerRadians, toTuple } from "@/renderer/coords";
import type { StageObject } from "@/stage/types";

const deckMaterial = {
  color: "#1b1e24",
  metalness: 0.32,
  roughness: 0.58,
};

const metalDark = {
  color: "#2a2f36",
  metalness: 0.7,
  roughness: 0.38,
};

interface StageObjectMeshProps {
  object: StageObject;
  selected: boolean;
  onSelect: (id: string) => void;
}

export function StageObjectMesh({ object, selected, onSelect }: StageObjectMeshProps) {
  const [width, height, depth] = toTuple(object.size);
  const groupRef = useRef<Group>(null);

  useEffect(() => {
    if (!object.visible) {
      registerSceneObject(object.id, null);
      return;
    }

    registerSceneObject(object.id, groupRef.current);
    return () => registerSceneObject(object.id, null);
  }, [object.id, object.visible]);

  if (!object.visible) {
    return null;
  }

  return (
    <group
      ref={groupRef}
      position={toTuple(object.position)}
      rotation={toEulerRadians(object.rotation)}
      scale={toTuple(object.scale)}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(object.id);
      }}
    >
      <StageGeometry object={object} width={width} height={height} depth={depth} />
      {selected ? (
        <mesh>
          <boxGeometry args={[width + 0.18, height + 0.18, depth + 0.18]} />
          <meshBasicMaterial color="#e0b15a" wireframe transparent opacity={0.85} />
        </mesh>
      ) : null}
    </group>
  );
}

function StageGeometry({
  object,
  width,
  height,
  depth,
}: {
  object: StageObject;
  width: number;
  height: number;
  depth: number;
}) {
  switch (object.kind) {
    case "deck":
      return (
        <group>
          <mesh>
            <boxGeometry args={[width, height, depth]} />
            <meshStandardMaterial {...deckMaterial} />
          </mesh>
          <mesh position={[0, height / 2 + 0.02, 0]}>
            <boxGeometry args={[width - 0.2, 0.04, depth - 0.2]} />
            <meshStandardMaterial color="#2a2e36" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0, -depth / 2 - 0.04]}>
            <boxGeometry args={[width, height * 0.72, 0.08]} />
            <meshStandardMaterial
              color="#0ea5c6"
              emissive="#0ea5c6"
              emissiveIntensity={0.55}
              toneMapped={false}
            />
          </mesh>
        </group>
      );
    case "led-wall":
      return <LedScreen width={width} height={height} hueShift={8} />;
    case "side-screen":
      return <LedScreen width={width} height={height} hueShift={40} />;
    case "dj-platform":
      return (
        <group>
          <mesh>
            <boxGeometry args={[width, height, depth]} />
            <meshStandardMaterial color="#15181e" metalness={0.4} roughness={0.45} />
          </mesh>
          <mesh position={[0, height / 2 + 0.08, 0]}>
            <boxGeometry args={[width * 0.72, 0.12, depth * 0.55]} />
            <meshStandardMaterial color="#2c313a" metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[0, height / 2 + 0.28, -0.2]}>
            <boxGeometry args={[1.4, 0.18, 0.7]} />
            <meshStandardMaterial color="#0f1115" />
          </mesh>
        </group>
      );
    case "tower":
      return (
        <group>
          <TrussMesh length={height} axis="y" />
          <mesh>
            <boxGeometry args={[width * 0.55, height * 0.92, 0.12]} />
            <meshStandardMaterial color="#12151a" />
          </mesh>
          <mesh position={[0, 0, depth / 2 - 0.2]}>
            <boxGeometry args={[width * 0.7, height * 0.7, 0.08]} />
            <meshStandardMaterial
              color="#16324a"
              emissive="#1d4f78"
              emissiveIntensity={0.4}
            />
          </mesh>
        </group>
      );
    case "truss": {
      const length = Math.max(width, height, depth);
      const axis =
        height > width && height > depth ? "y" : depth > width ? "z" : "x";
      return <TrussMesh length={length} axis={axis} />;
    }
    case "pa-wing":
      return (
        <group>
          {[-2.6, -1.3, 0, 1.3, 2.6].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <boxGeometry args={[width, 1.15, depth]} />
              <meshStandardMaterial {...metalDark} />
            </mesh>
          ))}
        </group>
      );
    case "ground-element":
      if (object.name.includes("Stair")) {
        return (
          <group>
            {[0, 1, 2, 3].map((step) => (
              <mesh key={step} position={[0, -height / 2 + 0.18 + step * 0.28, depth / 2 - step * 0.4]}>
                <boxGeometry args={[width, 0.22, 0.42]} />
                <meshStandardMaterial color="#242830" />
              </mesh>
            ))}
          </group>
        );
      }
      return (
        <mesh>
          <boxGeometry args={[width, height, depth]} />
          <meshStandardMaterial color="#3a404a" metalness={0.6} roughness={0.4} />
        </mesh>
      );
  }
}
