/**
 * Global haze density for volumetric beams (0 = clear air, 1 = thick festival fog).
 */
export const stageAtmosphereUniforms = {
  uHaze: { value: 0.44 },
  uTime: { value: 0 },
};

export function updateStageAtmosphere(elapsedSeconds: number, indoor: boolean): void {
  stageAtmosphereUniforms.uTime.value = elapsedSeconds;
  const base = indoor ? 0.4 : 0.28;
  const breathe = 0.05 * Math.sin(elapsedSeconds * 0.11);
  const swirl = 0.025 * Math.sin(elapsedSeconds * 0.37 + 1.2);
  stageAtmosphereUniforms.uHaze.value = base + breathe + swirl;
}

export function atmosphereFogColor(indoor: boolean): string {
  return indoor ? "#141820" : "#0a1018";
}

export function atmosphereFogDensity(indoor: boolean): number {
  return indoor ? 0.012 : 0.0065;
}