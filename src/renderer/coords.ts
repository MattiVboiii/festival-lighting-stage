import { degreesToRadians, type Vec3 } from "@/core/math";

export function toTuple(value: Vec3): [number, number, number] {
  return [value.x, value.y, value.z];
}

export function toEulerRadians(rotation: Vec3): [number, number, number] {
  return [
    degreesToRadians(rotation.x),
    degreesToRadians(rotation.y),
    degreesToRadians(rotation.z),
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (channel: number) =>
    Math.round(Math.min(1, Math.max(0, channel)) * 255)
      .toString(16)
      .padStart(2, "0");

  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}
