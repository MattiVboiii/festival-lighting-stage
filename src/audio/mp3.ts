export interface Mp3FormatInfo {
  sampleRate: number;
  channelCount: number;
}

const MPEG1_SAMPLE_RATES = [44100, 48000, 32000];
const MPEG2_SAMPLE_RATES = [22050, 24000, 16000];
const MPEG25_SAMPLE_RATES = [11025, 12000, 8000];

function id3v2Size(bytes: Uint8Array): number {
  if (bytes.length < 10) {
    return 0;
  }
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    return 0;
  }
  return (
    10 +
    (((bytes[6] ?? 0) & 0x7f) << 21) +
    (((bytes[7] ?? 0) & 0x7f) << 14) +
    (((bytes[8] ?? 0) & 0x7f) << 7) +
    ((bytes[9] ?? 0) & 0x7f)
  );
}

export function readMp3FormatInfo(buffer: ArrayBuffer): Mp3FormatInfo | null {
  const bytes = new Uint8Array(buffer);
  let offset = id3v2Size(bytes);
  const limit = Math.min(bytes.length - 4, offset + 128 * 1024);

  while (offset < limit) {
    const first = bytes[offset] ?? 0;
    const second = bytes[offset + 1] ?? 0;
    if (first === 0xff && (second & 0xe0) === 0xe0) {
      const versionBits = (second >> 3) & 0x03;
      const layerBits = (second >> 1) & 0x03;
      const third = bytes[offset + 2] ?? 0;
      const sampleRateIndex = (third >> 2) & 0x03;
      const channelMode = ((bytes[offset + 3] ?? 0) >> 6) & 0x03;
      if (layerBits === 0 || sampleRateIndex === 3 || versionBits === 1) {
        offset += 1;
        continue;
      }

      const sampleRate =
        versionBits === 3
          ? MPEG1_SAMPLE_RATES[sampleRateIndex]
          : versionBits === 2
            ? MPEG2_SAMPLE_RATES[sampleRateIndex]
            : MPEG25_SAMPLE_RATES[sampleRateIndex];
      if (!sampleRate) {
        offset += 1;
        continue;
      }

      return {
        sampleRate,
        channelCount: channelMode === 3 ? 1 : 2,
      };
    }
    offset += 1;
  }

  return null;
}
