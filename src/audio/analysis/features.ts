import { hannWindow, magnitudeSpectrum } from "@/audio/analysis/fft";
import { maxValue } from "@/core/math";
import type { EnergyCurve, FrequencyDistribution } from "@/audio/types";

export const FEATURE_FRAME_SIZE = 2048;
export const FEATURE_HOP_SIZE = 512;
export const CURVE_HOP_SECONDS = 0.05;

export interface FrameFeatures {
  hopSeconds: number;
  times: number[];
  rms: number[];
  spectralEnergy: number[];
  lowFrequencyEnergy: number[];
  lowMidFrequencyEnergy: number[];
  spectralFlux: number[];
  lowFlux: number[];
  midFlux: number[];
  highFlux: number[];
  centroidHz: number[];
  highFrequencyEnergy: number[];
  midFrequencyEnergy: number[];
  bandAverages: number[];
}

const BANDS = [
  { low: 20, high: 80, label: "sub" },
  { low: 80, high: 160, label: "bass" },
  { low: 160, high: 400, label: "low-mid" },
  { low: 400, high: 1200, label: "mid" },
  { low: 1200, high: 3500, label: "presence" },
  { low: 3500, high: 8000, label: "high" },
  { low: 8000, high: 16000, label: "air" },
];

function bandEnergy(
  magnitudes: Float32Array,
  sampleRate: number,
  frameSize: number,
  lowHz: number,
  highHz: number,
): number {
  const binHz = sampleRate / frameSize;
  const start = Math.max(1, Math.floor(lowHz / binHz));
  const end = Math.min(magnitudes.length - 1, Math.ceil(highHz / binHz));
  let sum = 0;
  for (let bin = start; bin <= end; bin += 1) {
    const value = magnitudes[bin] ?? 0;
    sum += value * value;
  }
  return sum;
}

function downsampleCurve(values: number[], sourceHop: number, targetHop: number): EnergyCurve {
  if (values.length === 0) {
    return { hopSeconds: targetHop, values: [] };
  }

  const duration = values.length * sourceHop;
  const count = Math.max(1, Math.ceil(duration / targetHop));
  const downsampled: number[] = [];

  for (let index = 0; index < count; index += 1) {
    const start = Math.floor((index * targetHop) / sourceHop);
    const end = Math.min(values.length, Math.floor(((index + 1) * targetHop) / sourceHop));
    let sum = 0;
    let n = 0;
    for (let cursor = start; cursor < Math.max(start + 1, end); cursor += 1) {
      sum += values[cursor] ?? 0;
      n += 1;
    }
    downsampled.push(n > 0 ? sum / n : 0);
  }

  const peak = Math.max(maxValue(downsampled), 1e-9);
  return {
    hopSeconds: targetHop,
    values: downsampled.map((value) => value / peak),
  };
}

export function extractFrameFeatures(samples: Float32Array, sampleRate: number): FrameFeatures {
  const window = hannWindow(FEATURE_FRAME_SIZE);
  const hopSeconds = FEATURE_HOP_SIZE / sampleRate;
  const times: number[] = [];
  const rms: number[] = [];
  const spectralEnergy: number[] = [];
  const lowFrequencyEnergy: number[] = [];
  const lowMidFrequencyEnergy: number[] = [];
  const spectralFlux: number[] = [];
  const lowFlux: number[] = [];
  const midFlux: number[] = [];
  const highFlux: number[] = [];
  const centroidHz: number[] = [];
  const highFrequencyEnergy: number[] = [];
  const midFrequencyEnergy: number[] = [];
  const bandSums = BANDS.map(() => 0);
  let previous: Float32Array | null = null;
  let frames = 0;

  for (let start = 0; start + FEATURE_FRAME_SIZE <= samples.length; start += FEATURE_HOP_SIZE) {
    const frame = new Float32Array(FEATURE_FRAME_SIZE);
    let squareSum = 0;
    for (let index = 0; index < FEATURE_FRAME_SIZE; index += 1) {
      const sample = samples[start + index] ?? 0;
      squareSum += sample * sample;
      frame[index] = sample * (window[index] ?? 0);
    }

    const magnitudes = magnitudeSpectrum(frame);
    let energy = 0;
    let weighted = 0;
    let flux = 0;
    const binHz = sampleRate / FEATURE_FRAME_SIZE;

    for (let bin = 1; bin < magnitudes.length; bin += 1) {
      const magnitude = magnitudes[bin] ?? 0;
      energy += magnitude * magnitude;
      weighted += magnitude * bin * binHz;
      if (previous) {
        const delta = magnitude - (previous[bin] ?? 0);
        if (delta > 0) {
          flux += delta;
        }
      }
    }

    times.push((start + FEATURE_FRAME_SIZE / 2) / sampleRate);
    rms.push(Math.sqrt(squareSum / FEATURE_FRAME_SIZE));
    spectralEnergy.push(energy);
    const low = bandEnergy(magnitudes, sampleRate, FEATURE_FRAME_SIZE, 20, 150);
    const mid = bandEnergy(magnitudes, sampleRate, FEATURE_FRAME_SIZE, 400, 2500);
    const high = bandEnergy(magnitudes, sampleRate, FEATURE_FRAME_SIZE, 5000, 14000);
    lowFrequencyEnergy.push(low);
    lowMidFrequencyEnergy.push(bandEnergy(magnitudes, sampleRate, FEATURE_FRAME_SIZE, 140, 500));
    midFrequencyEnergy.push(mid);
    highFrequencyEnergy.push(high);
    spectralFlux.push(flux);
    lowFlux.push(
      previous
        ? Math.max(0, low - bandEnergy(previous, sampleRate, FEATURE_FRAME_SIZE, 20, 150))
        : 0,
    );
    midFlux.push(
      previous
        ? Math.max(0, mid - bandEnergy(previous, sampleRate, FEATURE_FRAME_SIZE, 400, 2500))
        : 0,
    );
    highFlux.push(
      previous
        ? Math.max(0, high - bandEnergy(previous, sampleRate, FEATURE_FRAME_SIZE, 5000, 14000))
        : 0,
    );
    centroidHz.push(energy > 0 ? weighted / Math.sqrt(energy) : 0);
    BANDS.forEach((band, index) => {
      bandSums[index] = (bandSums[index] ?? 0) + bandEnergy(magnitudes, sampleRate, FEATURE_FRAME_SIZE, band.low, band.high);
    });
    previous = magnitudes;
    frames += 1;
  }

  return {
    hopSeconds,
    times,
    rms,
    spectralEnergy,
    lowFrequencyEnergy,
    lowMidFrequencyEnergy,
    spectralFlux,
    lowFlux,
    midFlux,
    highFlux,
    centroidHz,
    highFrequencyEnergy,
    midFrequencyEnergy,
    bandAverages: bandSums.map((value) => (frames > 0 ? value / frames : 0)),
  };
}

export function curvesFromFeatures(features: FrameFeatures): {
  rmsEnergy: EnergyCurve;
  spectralEnergy: EnergyCurve;
  lowFrequencyEnergy: EnergyCurve;
  spectralFlux: EnergyCurve;
  dynamicIntensity: EnergyCurve;
  frequencyDistribution: FrequencyDistribution;
} {
  const intensity = features.rms.map((value, index) => {
    const flux = features.spectralFlux[index] ?? 0;
    return value * 0.7 + flux * 0.3;
  });

  const bandPeak = Math.max(maxValue(features.bandAverages), 1e-9);

  return {
    rmsEnergy: downsampleCurve(features.rms, features.hopSeconds, CURVE_HOP_SECONDS),
    spectralEnergy: downsampleCurve(features.spectralEnergy, features.hopSeconds, CURVE_HOP_SECONDS),
    lowFrequencyEnergy: downsampleCurve(features.lowFrequencyEnergy, features.hopSeconds, CURVE_HOP_SECONDS),
    spectralFlux: downsampleCurve(features.spectralFlux, features.hopSeconds, CURVE_HOP_SECONDS),
    dynamicIntensity: downsampleCurve(intensity, features.hopSeconds, CURVE_HOP_SECONDS),
    frequencyDistribution: {
      bandsHz: BANDS,
      values: features.bandAverages.map((value) => value / bandPeak),
    },
  };
}

export function sampleCurve(curve: EnergyCurve, timeSeconds: number): number {
  if (curve.values.length === 0) {
    return 0;
  }
  const index = Math.min(
    curve.values.length - 1,
    Math.max(0, Math.round(timeSeconds / curve.hopSeconds)),
  );
  return curve.values[index] ?? 0;
}

export function averageCurve(curve: EnergyCurve, startSeconds: number, endSeconds: number): number {
  if (curve.values.length === 0) {
    return 0;
  }
  const start = Math.max(0, Math.floor(startSeconds / curve.hopSeconds));
  const end = Math.min(curve.values.length, Math.ceil(endSeconds / curve.hopSeconds));
  if (end <= start) {
    return sampleCurve(curve, startSeconds);
  }
  let sum = 0;
  for (let index = start; index < end; index += 1) {
    sum += curve.values[index] ?? 0;
  }
  return sum / (end - start);
}
