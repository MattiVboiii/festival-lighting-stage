"use client";

const cabinet = {
  color: "#14171c",
  metalness: 0.42,
  roughness: 0.46,
};

const grille = {
  color: "#0b0d10",
  metalness: 0.28,
  roughness: 0.62,
};

const cone = {
  color: "#1c2128",
  metalness: 0.18,
  roughness: 0.38,
};

const steel = {
  color: "#8b919a",
  metalness: 0.82,
  roughness: 0.28,
};

interface SpeakerArrayProps {
  name: string;
  width: number;
  height: number;
  depth: number;
}

function LineCabinet({
  width,
  height,
  depth,
  y,
}: {
  width: number;
  height: number;
  depth: number;
  y: number;
}) {
  return (
    <group position={[0, y, 0]}>
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial {...cabinet} />
      </mesh>
      <mesh position={[0, 0, -depth / 2 - 0.012]}>
        <boxGeometry args={[width * 0.92, height * 0.86, 0.024]} />
        <meshStandardMaterial {...grille} />
      </mesh>
      <mesh position={[0, height * 0.18, -depth / 2 - 0.03]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[width * 0.16, width * 0.2, 0.05, 16]} />
        <meshStandardMaterial color="#2a313a" metalness={0.55} roughness={0.32} />
      </mesh>
      {[-0.22, 0.22].map((offset) => (
        <mesh
          key={offset}
          position={[offset * width, -height * 0.18, -depth / 2 - 0.028]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[height * 0.22, height * 0.26, 0.04, 18]} />
          <meshStandardMaterial {...cone} />
        </mesh>
      ))}
      <mesh position={[0, height / 2 - 0.03, 0]}>
        <boxGeometry args={[width + 0.04, 0.04, depth + 0.04]} />
        <meshStandardMaterial {...steel} />
      </mesh>
    </group>
  );
}

function SubCabinet({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  const driver = Math.min(width, height) * 0.32;
  return (
    <group>
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial {...cabinet} />
      </mesh>
      <mesh position={[0, 0, -depth / 2 - 0.012]}>
        <boxGeometry args={[width * 0.94, height * 0.9, 0.03]} />
        <meshStandardMaterial {...grille} />
      </mesh>
      {[-0.24, 0.24].map((offset) => (
        <mesh
          key={offset}
          position={[offset * width, 0, -depth / 2 - 0.04]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[driver, driver * 1.08, 0.06, 22]} />
          <meshStandardMaterial {...cone} />
        </mesh>
      ))}
      <mesh position={[0, -height / 2 + 0.06, 0]}>
        <boxGeometry args={[width + 0.08, 0.12, depth + 0.08]} />
        <meshStandardMaterial color="#2a2e34" metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

export function SpeakerArray({ name, width, height, depth }: SpeakerArrayProps) {
  if (name.includes("Sub")) {
    return <SubCabinet width={width} height={height} depth={depth} />;
  }

  const cabinetCount = Math.max(2, Math.round(height / 0.72));
  const gap = 0.035;
  const cabinetHeight = (height - gap * (cabinetCount - 1)) / cabinetCount;
  const flown = name.includes("Flown") || name.includes("Hang");

  return (
    <group>
      {Array.from({ length: cabinetCount }, (_, index) => {
        const y =
          -height / 2 +
          cabinetHeight / 2 +
          index * (cabinetHeight + gap);
        return (
          <LineCabinet
            key={index}
            width={width * (0.96 - index * 0.008)}
            height={cabinetHeight}
            depth={depth * 0.92}
            y={y}
          />
        );
      })}
      {flown ? (
        <group>
          <mesh position={[0, height / 2 + 0.08, 0]}>
            <boxGeometry args={[width * 1.05, 0.1, depth * 0.7]} />
            <meshStandardMaterial {...steel} />
          </mesh>
          {name.includes("Hang")
            ? null
            : [-width * 0.32, width * 0.32].map((x) => (
                <mesh key={x} position={[x, height / 2 + 1.05, 0]}>
                  <cylinderGeometry args={[0.018, 0.018, 1.9, 8]} />
                  <meshStandardMaterial {...steel} />
                </mesh>
              ))}
        </group>
      ) : (
        <mesh position={[0, -height / 2 + 0.05, 0]}>
          <boxGeometry args={[width + 0.12, 0.1, depth + 0.1]} />
          <meshStandardMaterial color="#2c3138" metalness={0.55} roughness={0.38} />
        </mesh>
      )}
    </group>
  );
}
