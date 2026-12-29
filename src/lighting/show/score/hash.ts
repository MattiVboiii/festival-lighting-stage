export function fnv1a32(text: string, seed = 0x811c9dc5): number {
  let hash = seed >>> 0;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function mixHash(hash: number, value: number): number {
  let next = hash >>> 0;
  next ^= value >>> 0;
  next = Math.imul(next, 0x01000193);
  return next >>> 0;
}

export function quantize(value: number, digits = 3): string {
  if (!Number.isFinite(value)) {
    return "0";
  }
  return value.toFixed(digits);
}

export function hashToUnit(hash: number): number {
  return (hash >>> 0) / 4294967296;
}

export function fingerprintHex(hash: number): string {
  return (hash >>> 0).toString(16).padStart(8, "0");
}
