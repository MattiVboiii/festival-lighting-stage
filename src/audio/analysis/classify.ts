import type { FrameFeatures } from "@/audio/analysis/features";
import { pickPeaks } from "@/audio/analysis/rhythm";
import type {
  ClassificationCapability,
  SoundClass,
  SoundEvent,
  VocalRegion,
} from "@/audio/types";
import { createId } from "@/core/ids";
import { maxValue } from "@/core/math";

function nearestIndex(times: number[], timeSeconds: number): number {
  let best = 0;
  let bestDistance = Infinity;
  for (let index = 0; index < times.length; index += 1) {
    const distance = Math.abs((times[index] ?? 0) - timeSeconds);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }
  return best;
}

function event(
  timeSeconds: number,
  durationSeconds: number,
  soundClass: SoundClass,
  confidence: number,
): SoundEvent {
  return {
    id: createId("snd"),
    timeSeconds,
    durationSeconds,
    soundClass,
    confidence: Math.max(0, Math.min(1, confidence)),
    source: "heuristic-dsp",
  };
}

export function classificationCapabilities(
  vocalsFromMl: boolean,
): ClassificationCapability[] {
  return [
    {
      soundClass: "kick",
      source: "heuristic-dsp",
      available: true,
      detail:
        "Low-frequency onset energy. No licensed drum ML model is bundled.",
    },
    {
      soundClass: "snare",
      source: "heuristic-dsp",
      available: true,
      detail: "Mid/high transient energy with a short noisy decay.",
    },
    {
      soundClass: "hihat",
      source: "heuristic-dsp",
      available: true,
      detail: "High-frequency transient density.",
    },
    {
      soundClass: "bass",
      source: "heuristic-dsp",
      available: true,
      detail: "Sustained low-frequency energy, distinct from kick onsets.",
    },
    {
      soundClass: "synth",
      source: "heuristic-dsp",
      available: true,
      detail: "Sustained mid-band harmonic energy.",
    },
    {
      soundClass: "vocal",
      source: vocalsFromMl ? "ml" : "heuristic-dsp",
      available: true,
      detail: vocalsFromMl
        ? "Silero VAD mixed with a vocal-band harmonic heuristic for processed singing."
        : "Vocal-band energy heuristic used because the local VAD model was unavailable.",
    },
    {
      soundClass: "riser",
      source: "heuristic-dsp",
      available: true,
      detail: "Rising high-frequency energy over a sustained window.",
    },
    {
      soundClass: "impact",
      source: "heuristic-dsp",
      available: true,
      detail: "Broadband energy jumps with a sharp attack.",
    },
  ];
}

export function classifySounds(features: FrameFeatures): SoundEvent[] {
  const events: SoundEvent[] = [];
  const lowPeaks = pickPeaks(features.lowFlux, features.times, 1.7, 0.16);
  const fluxPeaks = pickPeaks(features.spectralFlux, features.times, 1.55, 0.06);
  const midPeaks = pickPeaks(features.midFlux, features.times, 1.85, 0.18);
  const highPeaks = pickPeaks(features.highFlux, features.times, 1.72, 0.11);

  for (const peak of lowPeaks) {
    const index = nearestIndex(features.times, peak.timeSeconds);
    const low = features.lowFrequencyEnergy[index] ?? 0;
    const high = features.highFrequencyEnergy[index] ?? 0;
    if (low > high * 0.7 && peak.strength >= 0.28) {
      events.push(
        event(peak.timeSeconds, 0.12, "kick", 0.5 + peak.strength * 0.4),
      );
    }
  }

  for (const peak of midPeaks) {
    const index = nearestIndex(features.times, peak.timeSeconds);
    const mid = features.midFrequencyEnergy[index] ?? 0;
    const high = features.highFrequencyEnergy[index] ?? 0;
    const low = features.lowFrequencyEnergy[index] ?? 0;
    if (
      mid > low * 0.82 &&
      mid + high * 0.35 > low * 0.7 &&
      peak.strength >= 0.34
    ) {
      events.push(
        event(peak.timeSeconds, 0.1, "snare", 0.4 + peak.strength * 0.35),
      );
    }
  }

  for (const peak of fluxPeaks) {
    const index = nearestIndex(features.times, peak.timeSeconds);
    const mid = features.midFrequencyEnergy[index] ?? 0;
    const high = features.highFrequencyEnergy[index] ?? 0;
    const low = features.lowFrequencyEnergy[index] ?? 0;
    if (low + mid + high > 0 && peak.strength > 0.72 && high > low * 0.4) {
      events.push(
        event(peak.timeSeconds, 0.18, "impact", 0.4 + peak.strength * 0.4),
      );
    }
  }

  for (const peak of highPeaks) {
    if (peak.strength < 0.42) {
      continue;
    }
    events.push(
      event(peak.timeSeconds, 0.06, "hihat", 0.38 + peak.strength * 0.4),
    );
  }

  const hop = features.hopSeconds;
  for (let index = 0; index < features.times.length; index += 8) {
    const timeSeconds = features.times[index] ?? 0;
    const low = features.lowFrequencyEnergy[index] ?? 0;
    const mid = features.midFrequencyEnergy[index] ?? 0;
    const high = features.highFrequencyEnergy[index] ?? 0;
    const flux = features.spectralFlux[index] ?? 0;
    if (low > mid && low > high && flux < low * 0.35) {
      events.push(event(timeSeconds, hop * 8, "bass", 0.42));
    }
    if (mid > low * 0.8 && mid > high && flux < mid * 0.4) {
      events.push(event(timeSeconds, hop * 8, "synth", 0.36));
    }
  }

  const window = Math.max(4, Math.round(1.2 / hop));
  for (
    let index = window;
    index < features.highFrequencyEnergy.length;
    index += window
  ) {
    const start = features.highFrequencyEnergy[index - window] ?? 0;
    const end = features.highFrequencyEnergy[index] ?? 0;
    if (
      end > start * 1.45 &&
      end > (features.lowFrequencyEnergy[index] ?? 0) * 0.4
    ) {
      events.push(
        event(features.times[index - window] ?? 0, window * hop, "riser", 0.4),
      );
    }
  }

  return events.sort((a, b) => a.timeSeconds - b.timeSeconds);
}

export function vocalRegionsFromProbabilities(
  probabilities: Array<{ timeSeconds: number; probability: number }>,
  source: VocalRegion["source"],
): VocalRegion[] {
  const regions: VocalRegion[] = [];
  let start: number | null = null;
  let confidenceSum = 0;
  let count = 0;
  let lastTime = 0;

  const flush = (endSeconds: number) => {
    if (start === null) {
      return;
    }
    if (endSeconds - start >= 0.18) {
      regions.push({
        startSeconds: start,
        endSeconds,
        confidence: count > 0 ? confidenceSum / count : 0,
        source,
      });
    }
    start = null;
    confidenceSum = 0;
    count = 0;
  };

  for (const frame of probabilities) {
    lastTime = frame.timeSeconds;
    if (frame.probability >= 0.55) {
      if (start === null) {
        start = frame.timeSeconds;
      }
      confidenceSum += frame.probability;
      count += 1;
    } else {
      flush(frame.timeSeconds);
    }
  }
  flush(lastTime);
  return mergeVocalRegions(regions);
}

export function mergeVocalRegions(
  regions: VocalRegion[],
  maxGapSeconds = 0.45,
): VocalRegion[] {
  const merged: VocalRegion[] = [];
  for (const region of regions) {
    const previous = merged.at(-1);
    if (
      previous &&
      region.startSeconds - previous.endSeconds <= maxGapSeconds
    ) {
      const previousDuration = previous.endSeconds - previous.startSeconds;
      const regionDuration = region.endSeconds - region.startSeconds;
      previous.endSeconds = region.endSeconds;
      previous.confidence =
        (previous.confidence * previousDuration +
          region.confidence * regionDuration) /
        Math.max(0.001, previousDuration + regionDuration);
      continue;
    }
    merged.push({ ...region });
  }
  return merged.filter(
    (region) => region.endSeconds - region.startSeconds >= 0.35,
  );
}

export function heuristicVocalProbabilities(
  features: FrameFeatures,
): Array<{ timeSeconds: number; probability: number }> {
  const midPeak = Math.max(maxValue(features.midFrequencyEnergy), 1e-9);
  const lowPeak = Math.max(maxValue(features.lowFrequencyEnergy), 1e-9);
  const highPeak = Math.max(maxValue(features.highFrequencyEnergy), 1e-9);
  return features.times.map((timeSeconds, index) => {
    const midRaw = features.midFrequencyEnergy[index] ?? 0;
    const lowRaw = features.lowFrequencyEnergy[index] ?? 0;
    const mid = midRaw / midPeak;
    const low = lowRaw / lowPeak;
    const high = (features.highFrequencyEnergy[index] ?? 0) / highPeak;
    const vocalRatio = midRaw / Math.max(midRaw + lowRaw, 1e-9);
    const crest = features.rms[index] ?? 1e-9;
    const peakEstimate = (features.spectralEnergy[index] ?? 0) * 0.25 + crest;
    const crestFactor = peakEstimate / Math.max(crest, 1e-9);
    const dropGroovePenalty =
      low > 0.58 && crestFactor < 4.2 && vocalRatio < 0.62 ? 0.08 : 1;
    const airPenalty = high > 0.86 ? 0.55 : 1;
    const bassPenalty = low > 0.62 ? 0.28 : 1;
    const flux = features.spectralFlux[index] ?? 0;
    const fluxPenalty = flux > (features.lowFlux[index] ?? 0) * 2.4 ? 0.7 : 1;
    return {
      timeSeconds,
      probability: Math.max(
        0,
        Math.min(
          1,
          Math.max(mid * 0.72, vocalRatio * 0.9) *
            bassPenalty *
            airPenalty *
            fluxPenalty *
            dropGroovePenalty,
        ),
      ),
    };
  });
}

export function mixVocalProbabilities(
  mlProbabilities: Array<{ timeSeconds: number; probability: number }>,
  features: FrameFeatures,
): Array<{ timeSeconds: number; probability: number }> {
  const harmonic = heuristicVocalProbabilities(features);
  if (mlProbabilities.length === 0) {
    return harmonic;
  }

  const harmonicTimes = harmonic.map((entry) => entry.timeSeconds);
  const lowPeak = Math.max(maxValue(features.lowFrequencyEnergy), 1e-9);
  return mlProbabilities.map((frame) => {
    const nearestIndexValue = nearestIndex(harmonicTimes, frame.timeSeconds);
    const nearest = harmonic[nearestIndexValue];
    const harmonicProbability = nearest?.probability ?? 0;
    const featureIndex = nearestIndex(features.times, frame.timeSeconds);
    const low = (features.lowFrequencyEnergy[featureIndex] ?? 0) / lowPeak;
    if (frame.probability >= 0.55) {
      return frame;
    }
    if (frame.probability < 0.55 && harmonicProbability >= 0.62 && low < 0.48) {
      return {
        timeSeconds: frame.timeSeconds,
        probability: Math.max(0.56, frame.probability, harmonicProbability * 0.92),
      };
    }
    return frame;
  });
}

export function vocalEventsFromRegions(regions: VocalRegion[]): SoundEvent[] {
  return regions.map((region) => ({
    id: createId("snd"),
    timeSeconds: region.startSeconds,
    durationSeconds: Math.max(0.05, region.endSeconds - region.startSeconds),
    soundClass: "vocal",
    confidence: region.confidence,
    source: region.source,
  }));
}
