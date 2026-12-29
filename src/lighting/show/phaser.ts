/**
 * Console-style phaser spread (MAtricks wings, ChamSys parts) and beat-step transitions.
 */

export type PhaserSpread =
  | "none"
  | "linear"
  | "wings2"
  | "odd-even"
  | "left-right"
  | "forward-back";

export type PhaserTransition = "sine" | "linear" | "snap" | "pwm";

/** Maps fixture index to phase offset 0..1 across the spread mode. */
export function spreadPhase(
  spread: PhaserSpread,
  index: number,
  count: number,
): number {
  if (count <= 1 || spread === "none") {
    return 0;
  }
  const center = (count - 1) / 2;
  switch (spread) {
    case "linear":
      return index / Math.max(1, count - 1);
    case "wings2": {
      const dist = Math.abs(index - center) / Math.max(0.5, center);
      return dist;
    }
    case "odd-even":
      return index % 2 === 0 ? 0 : 0.5;
    case "left-right":
      return index < count / 2 ? 0 : 0.5;
    case "forward-back": {
      const zOrder = index / Math.max(1, count - 1);
      return zOrder < 0.5 ? zOrder * 2 : (1 - zOrder) * 2;
    }
    default:
      return 0;
  }
}

/** Shape for one phaser step (0..1). */
export function transitionWaveform(
  transition: PhaserTransition,
  phase: number,
): number {
  const t = ((phase % 1) + 1) % 1;
  switch (transition) {
    case "snap":
      return t < 0.5 ? 0 : 1;
    case "pwm": {
      const duty = 0.35;
      return t < duty ? 1 : 0;
    }
    case "linear":
      return t < 0.5 ? t * 2 : 2 - t * 2;
    case "sine":
    default:
      return (1 - Math.cos(t * Math.PI * 2)) / 2;
  }
}

/**
 * Beat-synced phaser value: `widthBeats` is step length; `spreadOffset` shifts per fixture.
 */
export function beatPhaserLevel(input: {
  beatIndex: number;
  timeSinceBeat: number;
  beatPeriodSeconds: number;
  widthBeats: number;
  spreadOffset: number;
  transition: PhaserTransition;
}): number {
  const period = Math.max(0.08, input.beatPeriodSeconds);
  const stepSeconds = period * Math.max(0.25, input.widthBeats);
  const local =
    input.timeSinceBeat / stepSeconds +
    input.beatIndex / Math.max(0.25, input.widthBeats) +
    input.spreadOffset;
  return transitionWaveform(input.transition, local);
}