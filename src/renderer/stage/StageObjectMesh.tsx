"use client";

import { toEulerRadians, toTuple } from "@/renderer/coords";
import { registerSceneObject } from "@/renderer/objectRegistry";
import { LedScreen } from "@/renderer/stage/LedScreen";
import { SpeakerArray } from "@/renderer/stage/SpeakerArray";
import { TrussMesh } from "@/renderer/stage/TrussMesh";
import { WarehouseGeometry } from "@/renderer/stage/WarehouseGeometry";
import type { StageObject } from "@/stage/types";
import { useEffect, useLayoutEffect, useRef } from "react";
import type { Group, Material, Mesh } from "three";

const deckMaterial = {
  color: "#1b1e24",
  metalness: 0.32,
  roughness: 0.58,
};

interface StageObjectMeshProps {
  object: StageObject;
  selected: boolean;
  onSelect: (id: string) => void;
}

export function StageObjectMesh({
  object,
  selected,
  onSelect,
}: StageObjectMeshProps) {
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

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group || !object.visible) {
      return;
    }
    group.traverse((node) => {
      const mesh = node as Mesh;
      if (!mesh.isMesh) {
        return;
      }
      const materials = (
        Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      ) as Material[];
      const transparent = materials.some((material) => material.transparent);
      mesh.castShadow = !transparent;
      mesh.receiveShadow = true;
    });
  }, [object, selected]);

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
      <StageGeometry
        object={object}
        width={width}
        height={height}
        depth={depth}
      />
      {selected ? (
        <mesh>
          <boxGeometry args={[width + 0.18, height + 0.18, depth + 0.18]} />
          <meshBasicMaterial
            color="#e0b15a"
            wireframe
            transparent
            opacity={0.85}
          />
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
      if (object.name.includes("Island")) {
        return (
          <group>
            <mesh>
              <boxGeometry args={[width, height, depth]} />
              <meshStandardMaterial color="#3a342c" roughness={0.8} />
            </mesh>
            <mesh position={[0, height / 2 + 0.015, 0]}>
              <boxGeometry args={[width - 0.16, 0.03, depth - 0.16]} />
              <meshStandardMaterial color="#2a261f" roughness={0.86} />
            </mesh>
          </group>
        );
      }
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
            <meshStandardMaterial
              color="#15181e"
              metalness={0.4}
              roughness={0.45}
            />
          </mesh>
          <mesh position={[0, height / 2 + 0.08, 0]}>
            <boxGeometry args={[width * 0.72, 0.12, depth * 0.55]} />
            <meshStandardMaterial
              color="#2c313a"
              metalness={0.5}
              roughness={0.35}
            />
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
        <SpeakerArray
          name={object.name}
          width={width}
          height={height}
          depth={depth}
        />
      );
    case "ground-element":
      if (object.name.includes("Stair")) {
        const stepCount = Math.max(4, Math.round(height / 0.28));
        const rise = height / stepCount;
        const run = depth / stepCount;
        return (
          <group>
            {Array.from({ length: stepCount }, (_, step) => (
              <mesh
                key={step}
                position={[
                  0,
                  -height / 2 + rise / 2 + step * rise,
                  -depth / 2 + run / 2 + step * run,
                ]}
              >
                <boxGeometry args={[width, rise * 0.82, run * 0.92]} />
                <meshStandardMaterial color="#242830" />
              </mesh>
            ))}
          </group>
        );
      }
      if (object.name.includes("Barrier")) {
        return (
          <group>
            <mesh>
              <boxGeometry args={[width, height, depth]} />
              <meshStandardMaterial
                color="#8b9098"
                metalness={0.72}
                roughness={0.32}
              />
            </mesh>
            <mesh position={[0, height / 2 - 0.08, 0]}>
              <boxGeometry
                args={[Math.max(width, 0.08), 0.08, Math.max(depth, 0.08)]}
              />
              <meshStandardMaterial
                color="#c0c5cc"
                metalness={0.8}
                roughness={0.25}
              />
            </mesh>
          </group>
        );
      }
      return (
        <mesh>
          <boxGeometry args={[width, height, depth]} />
          <meshStandardMaterial
            color="#3a404a"
            metalness={0.6}
            roughness={0.4}
          />
        </mesh>
      );
    case "floor":
    case "wall":
    case "ceiling":
    case "pillar":
    case "prop":
      return (
        <WarehouseGeometry
          object={object}
          width={width}
          height={height}
          depth={depth}
        />
      );
  }
}
