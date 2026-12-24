"use client";

import type { StageObject } from "@/stage/types";

const concrete = {
  color: "#6d675e",
  metalness: 0.04,
  roughness: 0.92,
};

const stainedConcrete = {
  color: "#5c564d",
  metalness: 0.05,
  roughness: 0.86,
};

const brick = {
  color: "#5a463c",
  metalness: 0.03,
  roughness: 0.9,
};

const steel = {
  color: "#6d737c",
  metalness: 0.78,
  roughness: 0.34,
};

const darkSteel = {
  color: "#2c3138",
  metalness: 0.7,
  roughness: 0.38,
};

interface WarehouseGeometryProps {
  object: StageObject;
  width: number;
  height: number;
  depth: number;
}

export function WarehouseGeometry({
  object,
  width,
  height,
  depth,
}: WarehouseGeometryProps) {
  switch (object.kind) {
    case "floor":
      return <FloorMesh width={width} height={height} depth={depth} />;
    case "wall":
      return (
        <WallMesh
          name={object.name}
          width={width}
          height={height}
          depth={depth}
        />
      );
    case "ceiling":
      return <CeilingMesh width={width} height={height} depth={depth} />;
    case "pillar":
      return <PillarMesh width={width} height={height} depth={depth} />;
    case "prop":
      return (
        <PropMesh
          name={object.name}
          width={width}
          height={height}
          depth={depth}
        />
      );
    default:
      return (
        <mesh>
          <boxGeometry args={[width, height, depth]} />
          <meshStandardMaterial {...stainedConcrete} />
        </mesh>
      );
  }
}

function FloorMesh({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  const jointsX = [];
  for (let x = -width / 2 + 6; x < width / 2; x += 6) {
    jointsX.push(x);
  }
  const jointsZ = [];
  for (let z = -depth / 2 + 6; z < depth / 2; z += 6) {
    jointsZ.push(z);
  }

  return (
    <group>
      <mesh receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          color="#5c564d"
          metalness={0.08}
          roughness={0.48}
          polygonOffset
          polygonOffsetFactor={1}
          polygonOffsetUnits={1}
        />
      </mesh>
      {jointsX.map((x) => (
        <mesh
          key={`jx-${x}`}
          position={[x, height / 2 + 0.003, 0]}
          receiveShadow
        >
          <boxGeometry args={[0.04, 0.004, depth - 0.4]} />
          <meshStandardMaterial color="#2f2c28" roughness={0.95} />
        </mesh>
      ))}
      {jointsZ.map((z) => (
        <mesh
          key={`jz-${z}`}
          position={[0, height / 2 + 0.007, z]}
          receiveShadow
        >
          <boxGeometry args={[width - 0.4, 0.004, 0.04]} />
          <meshStandardMaterial color="#2f2c28" roughness={0.95} />
        </mesh>
      ))}
      <mesh
        position={[0, height / 2 + 0.0015, 8]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[7.4, 40]} />
        <meshStandardMaterial
          color="#3a332c"
          roughness={0.82}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
    </group>
  );
}

function WallMesh({
  name,
  width,
  height,
  depth,
}: {
  name: string;
  width: number;
  height: number;
  depth: number;
}) {
  const alongZ = depth > width;
  const span = alongZ ? depth : width;
  const windowCount = Math.max(3, Math.floor(span / 9));
  const windows = Array.from({ length: windowCount }, (_, index) => {
    const t = (index + 0.5) / windowCount - 0.5;
    return t * (span - 6);
  });

  return (
    <group>
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial {...brick} />
      </mesh>
      <mesh position={[0, -height / 2 + 1.1, 0]}>
        <boxGeometry
          args={[
            alongZ ? width + 0.04 : width,
            2.2,
            alongZ ? depth : depth + 0.04,
          ]}
        />
        <meshStandardMaterial {...concrete} />
      </mesh>
      {windows.map((offset) => (
        <mesh
          key={offset}
          position={
            alongZ
              ? [width > 0 ? 0 : 0, height / 2 - 2.6, offset]
              : [offset, height / 2 - 2.6, 0]
          }
        >
          <boxGeometry
            args={alongZ ? [width + 0.06, 1.7, 2.4] : [2.4, 1.7, depth + 0.06]}
          />
          <meshStandardMaterial
            color="#1a222c"
            emissive={name.includes("Rear") ? "#3a2418" : "#243044"}
            emissiveIntensity={0.28}
            metalness={0.2}
            roughness={0.18}
          />
        </mesh>
      ))}
    </group>
  );
}

function CeilingMesh({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  const ribs = [];
  for (let x = -width / 2 + 1.4; x < width / 2; x += 1.4) {
    ribs.push(x);
  }

  return (
    <group>
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          color="#1b1d21"
          metalness={0.45}
          roughness={0.62}
        />
      </mesh>
      {ribs.map((x) => (
        <mesh key={x} position={[x, -height / 2 - 0.05, 0]}>
          <boxGeometry args={[0.08, 0.1, depth - 0.8]} />
          <meshStandardMaterial {...darkSteel} />
        </mesh>
      ))}
      {[-12, 12].map((x) => (
        <mesh key={x} position={[x, -height / 2 - 0.02, 0]}>
          <boxGeometry args={[6.4, 0.06, 10]} />
          <meshStandardMaterial
            color="#2a3340"
            emissive="#6d7f96"
            emissiveIntensity={0.18}
            roughness={0.2}
          />
        </mesh>
      ))}
    </group>
  );
}

function PillarMesh({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  return (
    <group>
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial {...concrete} />
      </mesh>
      <mesh position={[0, -height / 2 + 0.55, 0]}>
        <boxGeometry args={[width + 0.08, 1.1, depth + 0.08]} />
        <meshStandardMaterial
          color="#c4a035"
          roughness={0.55}
          metalness={0.15}
        />
      </mesh>
      <mesh position={[0, -height / 2 + 0.55, 0]}>
        <boxGeometry args={[width + 0.1, 0.18, depth + 0.1]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.5} />
      </mesh>
      <mesh position={[0, height / 2 - 0.22, 0]}>
        <boxGeometry args={[width + 0.16, 0.28, depth + 0.16]} />
        <meshStandardMaterial {...steel} />
      </mesh>
    </group>
  );
}

function PropMesh({
  name,
  width,
  height,
  depth,
}: {
  name: string;
  width: number;
  height: number;
  depth: number;
}) {
  if (name.includes("Girder")) {
    return <GirderMesh width={width} height={height} depth={depth} />;
  }
  if (name.includes("HVAC")) {
    return <DuctMesh width={width} height={height} depth={depth} />;
  }
  if (
    name.includes("Pipe") ||
    name.includes("Cable Tray") ||
    name.includes("Motor")
  ) {
    return <PipeMesh width={width} height={height} depth={depth} />;
  }
  if (name.includes("Exit")) {
    return (
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          color="#0d3b24"
          emissive="#22c55e"
          emissiveIntensity={1.4}
          toneMapped={false}
        />
      </mesh>
    );
  }
  if (name.includes("Shutter")) {
    return <ShutterMesh width={width} height={height} depth={depth} />;
  }
  if (
    (name.includes("Mezzanine") || name.includes("VIP")) &&
    !name.includes("Rail") &&
    !name.includes("Stair")
  ) {
    return <MezzanineMesh width={width} height={height} depth={depth} />;
  }
  if (name.includes("Rail") || name.includes("Cage")) {
    return <RailMesh width={width} height={height} depth={depth} />;
  }
  if (name.includes("Dock") || name.includes("Pallet")) {
    return (
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color="#5b5348" roughness={0.86} />
      </mesh>
    );
  }
  if (
    name.includes("Crate") ||
    name.includes("Case") ||
    name.includes("Monitor")
  ) {
    return (
      <group>
        <mesh>
          <boxGeometry args={[width, height, depth]} />
          <meshStandardMaterial
            color={name.includes("Monitor") ? "#14171c" : "#1c1f24"}
            metalness={0.35}
            roughness={0.48}
          />
        </mesh>
        <mesh position={[0, 0, depth / 2 + 0.01]}>
          <boxGeometry args={[width * 0.72, height * 0.18, 0.03]} />
          <meshStandardMaterial
            color="#8d939c"
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>
      </group>
    );
  }
  if (name.includes("Lamp")) {
    return (
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          color="#3a2a18"
          emissive="#ffb15a"
          emissiveIntensity={1.1}
          toneMapped={false}
        />
      </mesh>
    );
  }
  if (name.includes("Ramp")) {
    return (
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color="#2a2d32" roughness={0.7} />
      </mesh>
    );
  }

  return (
    <mesh>
      <boxGeometry args={[width, height, depth]} />
      <meshStandardMaterial {...darkSteel} />
    </mesh>
  );
}

function GirderMesh({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  const alongZ = depth >= width;
  return (
    <group>
      <mesh>
        <boxGeometry args={[width, height * 0.22, depth]} />
        <meshStandardMaterial {...steel} />
      </mesh>
      <mesh position={[0, height * 0.38, 0]}>
        <boxGeometry
          args={
            alongZ
              ? [width * 1.7, height * 0.16, depth]
              : [width, height * 0.16, depth * 1.7]
          }
        />
        <meshStandardMaterial {...steel} />
      </mesh>
      <mesh position={[0, -height * 0.38, 0]}>
        <boxGeometry
          args={
            alongZ
              ? [width * 1.7, height * 0.16, depth]
              : [width, height * 0.16, depth * 1.7]
          }
        />
        <meshStandardMaterial {...steel} />
      </mesh>
    </group>
  );
}

function DuctMesh({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  const flanges = [];
  for (let z = -depth / 2 + 3; z < depth / 2; z += 6) {
    flanges.push(z);
  }

  return (
    <group>
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          color="#8b9096"
          metalness={0.72}
          roughness={0.32}
        />
      </mesh>
      {flanges.map((z) => (
        <mesh key={z} position={[0, 0, z]}>
          <boxGeometry args={[width + 0.08, height + 0.08, 0.08]} />
          <meshStandardMaterial {...steel} />
        </mesh>
      ))}
    </group>
  );
}

function PipeMesh({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  const length = Math.max(width, height, depth);
  const radius = Math.min(width, height, depth) / 2;
  const rotation: [number, number, number] =
    height >= width && height >= depth
      ? [0, 0, 0]
      : depth >= width
        ? [Math.PI / 2, 0, 0]
        : [0, 0, Math.PI / 2];

  return (
    <mesh rotation={rotation}>
      <cylinderGeometry args={[radius, radius, length, 12]} />
      <meshStandardMaterial color="#9aa1a8" metalness={0.8} roughness={0.28} />
    </mesh>
  );
}

function ShutterMesh({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  const slats = [];
  for (let y = -height / 2 + 0.18; y < height / 2; y += 0.28) {
    slats.push(y);
  }

  return (
    <group>
      {slats.map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <boxGeometry args={[width, 0.2, depth]} />
          <meshStandardMaterial
            color="#3d434c"
            metalness={0.55}
            roughness={0.42}
          />
        </mesh>
      ))}
    </group>
  );
}

function MezzanineMesh({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  return (
    <group>
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color="#3a342c" roughness={0.78} />
      </mesh>
      {[-depth / 2 + 1, depth / 2 - 1].map((z) => (
        <mesh key={z} position={[0, -2.4, z]}>
          <boxGeometry args={[0.22, 4.8, 0.22]} />
          <meshStandardMaterial {...steel} />
        </mesh>
      ))}
    </group>
  );
}

function RailMesh({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  return (
    <group>
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          color="#8b9098"
          metalness={0.7}
          roughness={0.35}
          transparent
          opacity={0.55}
        />
      </mesh>
      <mesh position={[0, height / 2 - 0.05, 0]}>
        <boxGeometry
          args={[Math.max(width, 0.06), 0.06, Math.max(depth, 0.06)]}
        />
        <meshStandardMaterial {...steel} />
      </mesh>
    </group>
  );
}
