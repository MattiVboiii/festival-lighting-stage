export interface DecodedPcm {
  samples: Float32Array;
  sampleRate: number;
  channelCount: number;
}

function writeString(view: DataView, offset: number, value: string): void {
  for (let index = 0; index < value.length; index += 1) {
    view.setUint8(offset + index, value.charCodeAt(index));
  }
}

export function encodeWavPcm16(
  samples: Float32Array,
  sampleRate: number,
): ArrayBuffer {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let index = 0; index < samples.length; index += 1) {
    const clipped = Math.max(-1, Math.min(1, samples[index] ?? 0));
    view.setInt16(offset, Math.round(clipped * 32767), true);
    offset += 2;
  }

  return buffer;
}

export interface WavFormatInfo {
  sampleRate: number;
  channelCount: number;
  bitsPerSample: number;
  audioFormat: number;
}

function fourCc(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

export function readWavFormatInfo(buffer: ArrayBuffer): WavFormatInfo | null {
  if (buffer.byteLength < 12) {
    return null;
  }

  const view = new DataView(buffer);
  if (fourCc(view, 0) !== "RIFF" || fourCc(view, 8) !== "WAVE") {
    return null;
  }

  let offset = 12;
  while (offset + 8 <= view.byteLength) {
    const chunkId = fourCc(view, offset);
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkData = offset + 8;
    if (chunkId === "fmt " && chunkData + 16 <= view.byteLength) {
      return {
        audioFormat: view.getUint16(chunkData, true),
        channelCount: view.getUint16(chunkData + 2, true),
        sampleRate: view.getUint32(chunkData + 4, true),
        bitsPerSample: view.getUint16(chunkData + 14, true),
      };
    }
    offset = chunkData + chunkSize + (chunkSize % 2);
  }

  return null;
}

export function decodeWavPcm(buffer: ArrayBuffer): DecodedPcm {
  const view = new DataView(buffer);
  const format = readWavFormatInfo(buffer);
  if (!format) {
    throw new Error("File is not a RIFF/WAVE audio file.");
  }

  let offset = 12;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= view.byteLength) {
    const chunkId = fourCc(view, offset);
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkData = offset + 8;

    if (chunkId === "data") {
      dataOffset = chunkData;
      dataSize = chunkSize;
    }

    offset = chunkData + chunkSize + (chunkSize % 2);
  }

  const { sampleRate, channelCount, bitsPerSample, audioFormat } = format;

  if (dataOffset < 0 || sampleRate <= 0 || channelCount <= 0) {
    throw new Error("WAV file is missing format or sample data.");
  }
  if (audioFormat !== 1 || bitsPerSample !== 16) {
    throw new Error(
      "Only 16-bit PCM WAV files can be decoded by the local WAV reader.",
    );
  }

  const frameCount = Math.floor(dataSize / (channelCount * 2));
  const samples = new Float32Array(frameCount);
  for (let frame = 0; frame < frameCount; frame += 1) {
    let mixed = 0;
    for (let channel = 0; channel < channelCount; channel += 1) {
      const sampleOffset = dataOffset + (frame * channelCount + channel) * 2;
      mixed += view.getInt16(sampleOffset, true) / 32768;
    }
    samples[frame] = mixed / channelCount;
  }

  return { samples, sampleRate, channelCount };
}

export function computeWaveformPeaks(
  samples: Float32Array,
  bucketCount = 1600,
): number[] {
  if (samples.length === 0) {
    return [];
  }

  const buckets = Math.max(32, Math.min(bucketCount, samples.length));
  const peaks: number[] = [];
  const bucketSize = samples.length / buckets;

  for (let bucket = 0; bucket < buckets; bucket += 1) {
    const start = Math.floor(bucket * bucketSize);
    const end = Math.min(samples.length, Math.floor((bucket + 1) * bucketSize));
    let peak = 0;
    for (let index = start; index < end; index += 1) {
      peak = Math.max(peak, Math.abs(samples[index] ?? 0));
    }
    peaks.push(peak);
  }

  return peaks;
}
