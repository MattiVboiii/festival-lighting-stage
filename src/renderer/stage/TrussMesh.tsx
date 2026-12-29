"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { TRUSS_CHORD_RADIUS, TRUSS_SECTION } from "@/stage/edmMainstage";

const CHORD_RADIUS = TRUSS_CHORD_RADIUS;
const BRACE_RADIUS = 0.016;
const SECTION = TRUSS_SECTION;
const BAY = 0.5;

const metalMaterial = new THREE.MeshStandardMaterial({
  color: "#9aa3ad",
  metalness: 0.9,
  roughness: 0.22,
  envMapIntensity: 0.65,
});

const chordGeometry = new THREE.CylinderGeometry(CHORD_RADIUS, CHORD_RADIUS, 1, 8);
const braceGeometry = new THREE.CylinderGeometry(BRACE_RADIUS, BRACE_RADIUS, 1, 6);

interface TrussMeshProps {
  length: number;
  axis?: "x" | "y" | "z";
}

function createBraceMatrices(length: number): THREE.Matrix4[] {
  const bayCount = Math.max(1, Math.round(length / BAY));
  const bay = length / bayCount;
  const half = SECTION / 2;
  const matrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const faces: Array<[[number, number], [number, number]]> = [
    [
      [half, half],
      [half, -half],
    ],
    [
      [-half, half],
      [-half, -half],
    ],
    [
      [half, half],
      [-half, half],
    ],
    [
      [half, -half],
      [-half, -half],
    ],
  ];

  for (let bayIndex = 0; bayIndex < bayCount; bayIndex += 1) {
    const x0 = -length / 2 + bayIndex * bay;
    const x1 = x0 + bay;

    for (const face of faces) {
      const start = bayIndex % 2 === 0 ? face[0] : face[1];
      const end = bayIndex % 2 === 0 ? face[1] : face[0];
      const from = new THREE.Vector3(x0, start[0], start[1]);
      const to = new THREE.Vector3(x1, end[0], end[1]);
      const direction = to.clone().sub(from);
      const mid = from.clone().add(to).multiplyScalar(0.5);

      dummy.position.copy(mid);
      dummy.scale.set(1, direction.length(), 1);
      dummy.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        direction.normalize(),
      );
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }
  }

  return matrices;
}

export function TrussMesh({ length, axis = "x" }: TrussMeshProps) {
  const bracesRef = useRef<THREE.InstancedMesh>(null);
  const matrices = useMemo(() => createBraceMatrices(length), [length]);

  useLayoutEffect(() => {
    const mesh = bracesRef.current;
    if (!mesh) {
      return;
    }

    matrices.forEach((matrix, index) => {
      mesh.setMatrixAt(index, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [matrices]);

  const rotation: [number, number, number] =
    axis === "y" ? [0, 0, Math.PI / 2] : axis === "z" ? [0, Math.PI / 2, 0] : [0, 0, 0];

  const half = SECTION / 2;
  const chords: Array<[number, number]> = [
    [half, half],
    [half, -half],
    [-half, half],
    [-half, -half],
  ];

  return (
    <group rotation={rotation}>
      {chords.map(([y, z]) => (
        <mesh
          key={`${y}-${z}`}
          geometry={chordGeometry}
          material={metalMaterial}
          position={[0, y, z]}
          rotation={[0, 0, Math.PI / 2]}
          scale={[1, length, 1]}
        />
      ))}
      <instancedMesh
        ref={bracesRef}
        args={[braceGeometry, metalMaterial, matrices.length]}
        frustumCulled={false}
      />
      {Array.from(
        { length: Math.max(1, Math.floor(length / 2.4)) },
        (_, index) => (
          <group
            key={`clamp-${index}`}
            position={[-length / 2 + 0.35 + index * 2.4, half, half]}
          >
            <mesh>
              <boxGeometry args={[0.11, 0.07, 0.06]} />
              <meshStandardMaterial
                color="#3c4149"
                metalness={0.9}
                roughness={0.24}
              />
            </mesh>
            <mesh position={[0, -0.05, -0.04]} rotation={[0.45, 0, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.09, 8]} />
              <meshStandardMaterial
                color="#686f78"
                metalness={0.92}
                roughness={0.2}
              />
            </mesh>
          </group>
        ),
      )}
    </group>
  );
}
