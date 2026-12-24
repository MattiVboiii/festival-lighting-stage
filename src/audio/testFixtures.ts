export const TEST_SAMPLE_RATE = 44100;
export const TEST_BPM = 120;

export function createClickTrack(options?: {
  durationSeconds?: number;
  bpm?: number;
  sampleRate?: number;
}): Float32Array {
  const durationSeconds = options?.durationSeconds ?? 8;
  const bpm = options?.bpm ?? TEST_BPM;
  const sampleRate = options?.sampleRate ?? TEST_SAMPLE_RATE;
  const samples = new Float32Array(Math.floor(durationSeconds * sampleRate));
  const interval = 60 / bpm;

  for (let beat = 0; beat * interval < durationSeconds; beat += 1) {
    const start = Math.floor(beat * interval * sampleRate);
    const frequency = beat % 2 === 0 ? 60 : 180;
    for (
      let index = 0;
      index < 1200 && start + index < samples.length;
      index += 1
    ) {
      const envelope = Math.exp(-index / 220);
      samples[start + index] =
        Math.sin((2 * Math.PI * frequency * index) / sampleRate) * envelope;
    }
  }

  return samples;
}

export function createHardDanceTrack(): Float32Array {
  const sampleRate = TEST_SAMPLE_RATE;
  const durationSeconds = 24;
  const samples = createClickTrack({
    durationSeconds,
    sampleRate,
    bpm: 150,
  });

  for (let index = 0; index < samples.length; index += 1) {
    const time = index / sampleRate;
    const bass = Math.sin((2 * Math.PI * 50 * index) / sampleRate) * 0.22;
    if (time < 8) {
      samples[index] = (samples[index] ?? 0) * 0.18 + bass * 0.15;
    } else if (time < 20) {
      samples[index] = (samples[index] ?? 0) * 1.2 + bass;
    } else {
      samples[index] = (samples[index] ?? 0) * 0.2 + bass * 0.1;
    }
  }

  return samples;
}

export function createStructuredTrack(): Float32Array {
  const sampleRate = TEST_SAMPLE_RATE;
  const durationSeconds = 16;
  const samples = createClickTrack({
    durationSeconds,
    sampleRate,
    bpm: TEST_BPM,
  });

  for (let index = 0; index < samples.length; index += 1) {
    const time = index / sampleRate;
    const bed = Math.sin((2 * Math.PI * 220 * index) / sampleRate) * 0.04;
    if (time < 4) {
      samples[index] = (samples[index] ?? 0) * 0.25 + bed;
    } else if (time < 8) {
      samples[index] = (samples[index] ?? 0) * 0.55 + bed * 1.4;
    } else if (time < 12) {
      samples[index] =
        (samples[index] ?? 0) * 1.15 +
        Math.sin((2 * Math.PI * 55 * index) / sampleRate) * 0.2;
    } else {
      samples[index] = (samples[index] ?? 0) * 0.3 + bed * 0.5;
    }
  }

  return samples;
}
