import type { MeshStandardMaterialParameters } from "three";

export const fixtureMatte: MeshStandardMaterialParameters = {
  color: "#0c0f14",
  metalness: 0.28,
  roughness: 0.78,
};

export const fixtureMetal: MeshStandardMaterialParameters = {
  color: "#1e242c",
  metalness: 0.9,
  roughness: 0.24,
  envMapIntensity: 0.55,
};

export const fixtureChrome: MeshStandardMaterialParameters = {
  color: "#9ca3ad",
  metalness: 0.96,
  roughness: 0.14,
  envMapIntensity: 0.7,
};

export const fixtureRubber: MeshStandardMaterialParameters = {
  color: "#14181c",
  metalness: 0.05,
  roughness: 0.92,
};

export const bezelDark: MeshStandardMaterialParameters = {
  color: "#06080c",
  metalness: 0.55,
  roughness: 0.42,
};

export function emissiveLens(color: string, dimmer: number, hot = 1): MeshStandardMaterialParameters {
  return {
    color,
    emissive: color,
    emissiveIntensity: 0.85 + dimmer * (2.8 * hot),
    toneMapped: false,
  };
}