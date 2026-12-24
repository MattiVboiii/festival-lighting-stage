export function mixToMono(channels: Float32Array[]): Float32Array {
  if (channels.length === 0) {
    return new Float32Array();
  }
  if (channels.length === 1) {
    return channels[0] ?? new Float32Array();
  }

  const length = channels[0]?.length ?? 0;
  const mixed = new Float32Array(length);
  for (let index = 0; index < length; index += 1) {
    let sum = 0;
    for (const channel of channels) {
      sum += channel[index] ?? 0;
    }
    mixed[index] = sum / channels.length;
  }
  return mixed;
}

export function resampleLinear(
  samples: Float32Array,
  sourceRate: number,
  targetRate: number,
): Float32Array {
  if (sourceRate === targetRate) {
    return samples;
  }
  if (sourceRate <= 0 || targetRate <= 0 || samples.length === 0) {
    return new Float32Array();
  }

  const ratio = sourceRate / targetRate;
  const outputLength = Math.max(1, Math.round(samples.length / ratio));
  const output = new Float32Array(outputLength);

  for (let index = 0; index < outputLength; index += 1) {
    const sourceIndex = index * ratio;
    const left = Math.floor(sourceIndex);
    const right = Math.min(samples.length - 1, left + 1);
    const fraction = sourceIndex - left;
    const a = samples[left] ?? 0;
    const b = samples[right] ?? 0;
    output[index] = a + (b - a) * fraction;
  }

  return output;
}
