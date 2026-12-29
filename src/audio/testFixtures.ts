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
    const frequency = beat % 2 === 0 ? 60 : 90;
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

export function createFestivalFormTrack(): Float32Array {
  const sampleRate = TEST_SAMPLE_RATE;
  const durationSeconds = 48;
  const bpm = 128;
  const samples = new Float32Array(Math.floor(durationSeconds * sampleRate));
  const interval = 60 / bpm;

  for (let beat = 0; beat * interval < durationSeconds; beat += 1) {
    const time = beat * interval;
    const start = Math.floor(time * sampleRate);
    let amp = 0.08;
    if (time >= 8 && time < 16) {
      amp = 0.22;
    } else if (time >= 16 && time < 24) {
      amp = 0.18 + (time - 16) * 0.04;
    } else if (time >= 24 && time < 38) {
      amp = 0.95;
    } else if (time >= 38) {
      amp = 0.12;
    }
    for (let index = 0; index < 1600 && start + index < samples.length; index += 1) {
      const envelope = Math.exp(-index / 260);
      samples[start + index] +=
        Math.sin((2 * Math.PI * 55 * index) / sampleRate) * envelope * amp;
      if (beat % 2 === 1) {
        samples[start + index] +=
          Math.sin((2 * Math.PI * 1900 * index) / sampleRate) * envelope * amp * 0.22;
      }
    }
  }

  for (let index = 0; index < samples.length; index += 1) {
    const time = index / sampleRate;
    const vocal =
      time >= 8 && time < 16
        ? Math.sin((2 * Math.PI * 420 * index) / sampleRate) * 0.08
        : 0;
    const bass =
      Math.sin((2 * Math.PI * 48 * index) / sampleRate) *
      (time >= 24 && time < 38 ? 0.28 : 0.03);
    const rise =
      time >= 16 && time < 24
        ? Math.sin((2 * Math.PI * (800 + (time - 16) * 400) * index) / sampleRate) *
          0.05
        : 0;
    samples[index] = (samples[index] ?? 0) + vocal + bass + rise;
  }

  return samples;
}

export function createGenreTrack(options: {
  bpm: number;
  durationSeconds?: number;
  dropStart?: number;
  hatRate?: number;
}): Float32Array {
  const sampleRate = TEST_SAMPLE_RATE;
  const durationSeconds = options.durationSeconds ?? 32;
  const samples = new Float32Array(Math.floor(durationSeconds * sampleRate));
  const interval = 60 / options.bpm;
  const dropStart = options.dropStart ?? 16;
  const hatRate = options.hatRate ?? 2;

  for (let beat = 0; beat * interval < durationSeconds; beat += 1) {
    const time = beat * interval;
    const start = Math.floor(time * sampleRate);
    const amp = time < 8 ? 0.12 : time < dropStart ? 0.28 : 0.92;
    for (let index = 0; index < 1400 && start + index < samples.length; index += 1) {
      const envelope = Math.exp(-index / 240);
      samples[start + index] +=
        Math.sin((2 * Math.PI * 52 * index) / sampleRate) * envelope * amp;
    }
    for (let hat = 1; hat < hatRate; hat += 1) {
      const hatStart = Math.floor((time + (interval * hat) / hatRate) * sampleRate);
      for (let index = 0; index < 400 && hatStart + index < samples.length; index += 1) {
        samples[hatStart + index] +=
          Math.sin((2 * Math.PI * 6200 * index) / sampleRate) *
          Math.exp(-index / 80) *
          amp *
          0.18;
      }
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
