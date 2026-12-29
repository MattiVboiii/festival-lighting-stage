export const PERSON_HEIGHT = 1.75;
export const MOVING_HEAD_HEIGHT = 0.84;
export const BLINDER_WIDTH = 1.16;
export const BLINDER_HEIGHT = 0.86;
export const BLINDER_DEPTH = 0.28;
export const LED_STRIP_LENGTH = 7.2;
export const LED_BAR_LENGTH = 1.22;

export function blinderMountY(surfaceY: number): number {
  return surfaceY + BLINDER_HEIGHT / 2 + 0.04;
}

export function verticalStripCenterY(bottomY: number): number {
  return bottomY + LED_STRIP_LENGTH / 2;
}
