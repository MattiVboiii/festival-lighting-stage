/**
 * Global haze density for volumetric beams (scales shaft brightness in air).
 */
export const stageAtmosphereUniforms = {
  uHaze: { value: 1 },
  uTime: { value: 0 },
};

export function updateStageAtmosphere(elapsedSeconds: number, indoor: boolean): void {
  stageAtmosphereUniforms.uTime.value = elapsedSeconds;
  const base = indoor ? 0.92 : 0.78;
  const breathe = 0.06 * Math.sin(elapsedSeconds * 0.14);
  stageAtmosphereUniforms.uHaze.value = base + breathe;
}

/** Very light fog for depth only; keep scene dark. */
export function atmosphereFogColor(indoor: boolean): string {
  return indoor ? "#06080c" : "#040608";
}

export function atmosphereFogDensity(indoor: boolean): number {
  return indoor ? 0.0014 : 0.0008;
}