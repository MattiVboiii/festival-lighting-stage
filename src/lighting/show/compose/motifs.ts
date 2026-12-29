import { clamp01 } from "@/core/math";
import type { PhraseCue } from "@/lighting/show/rigCue";
import type {
  ShowPhraseRecord,
  SpatialMotionMode,
  TrajectoryKind,
} from "@/lighting/show/types";

export interface MotifState {
  id: string;
  appearance: number;
  kind: TrajectoryKind;
  spatialMode: SpatialMotionMode;
  beamLook: PhraseCue["beamLook"];
  colorKey: string;
}

export function colorKey(colors: PhraseCue["colors"]): string {
  return `${colors.color.r.toFixed(2)}:${colors.color.g.toFixed(2)}:${colors.secondary.r.toFixed(2)}`;
}

export function phraseSimilarity(
  current: Pick<
    ShowPhraseRecord,
    "groups" | "movement" | "colors" | "features"
  > & { spatialMode?: SpatialMotionMode; trajectoryKind?: TrajectoryKind },
  previous: Pick<
    ShowPhraseRecord,
    "groups" | "movement" | "colors" | "features"
  > & { spatialMode?: SpatialMotionMode; trajectoryKind?: TrajectoryKind },
): number {
  const currentCast = current.groups
    .filter((entry) => entry.assignment !== "inactive")
    .map((entry) => entry.role)
    .sort()
    .join(",");
  const previousCast = previous.groups
    .filter((entry) => entry.assignment !== "inactive")
    .map((entry) => entry.role)
    .sort()
    .join(",");
  const cast = currentCast === previousCast ? 1 : 0.25;
  const movement = current.movement === previous.movement ? 1 : 0.2;
  const spatial =
    current.spatialMode === previous.spatialMode ? 1 : 0.15;
  const trajectory =
    current.trajectoryKind === previous.trajectoryKind ? 1 : 0.2;
  const color =
    1 -
    clamp01(
      Math.abs(current.colors.color.r - previous.colors.color.r) +
        Math.abs(current.colors.color.g - previous.colors.color.g) +
        Math.abs(current.colors.color.b - previous.colors.color.b),
    );
  const density =
    1 - clamp01(Math.abs(current.features.density - previous.features.density));
  return clamp01(
    cast * 0.22 +
      movement * 0.2 +
      spatial * 0.16 +
      trajectory * 0.16 +
      color * 0.16 +
      density * 0.1,
  );
}

export function developMotif(
  motif: MotifState | null,
  dropIndex: number,
  seedUnit: number,
): MotifState {
  if (!motif) {
    return {
      id: `motif-${dropIndex}-${Math.floor(seedUnit * 97)}`,
      appearance: 1,
      kind: seedUnit < 0.5 ? "bezier" : "spatial",
      spatialMode: seedUnit < 0.5 ? "symmetry" : "oppose",
      beamLook: seedUnit < 0.5 ? "fan" : "cross",
      colorKey: "primary",
    };
  }
  return {
    ...motif,
    appearance: motif.appearance + 1,
    kind: motif.kind === "bezier" ? "spline" : motif.kind === "spatial" ? "orbit" : "bezier",
    spatialMode:
      motif.spatialMode === "symmetry"
        ? "diverge"
        : motif.spatialMode === "oppose"
          ? "converge"
          : "layered",
    beamLook: motif.beamLook === "fan" ? "cross" : "fan",
  };
}
