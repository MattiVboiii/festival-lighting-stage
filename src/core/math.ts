export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export const ZERO_VEC3: Vec3 = { x: 0, y: 0, z: 0 };

export const UNIT_SCALE: Vec3 = { x: 1, y: 1, z: 1 };

export function vec3(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

export function cloneVec3(value: Vec3): Vec3 {
  return { x: value.x, y: value.y, z: value.z };
}

export function rgb(r: number, g: number, b: number): Rgb {
  return { r, g, b };
}

export function cloneRgb(value: Rgb): Rgb {
  return { r: value.r, g: value.g, b: value.b };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function maxValue(values: ArrayLike<number>, fallback = 0): number {
  let peak = fallback;
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index] ?? fallback;
    if (value > peak) {
      peak = value;
    }
  }
  return peak;
}

export function degreesToRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function radiansToDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isVec3(value: unknown): value is Vec3 {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    isFiniteNumber(candidate.x) &&
    isFiniteNumber(candidate.y) &&
    isFiniteNumber(candidate.z)
  );
}

export function isRgb(value: unknown): value is Rgb {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    isFiniteNumber(candidate.r) &&
    isFiniteNumber(candidate.g) &&
    isFiniteNumber(candidate.b)
  );
}
