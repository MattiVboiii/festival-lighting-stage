import {
  detectAudioFormat,
  isSupportedAudioFile,
  MAX_AUDIO_BYTES,
  MAX_AUDIO_SECONDS,
} from "@/audio/formats";
import { mixToMono } from "@/audio/resample";
import type { AudioAsset } from "@/audio/types";
import { readMp3FormatInfo } from "@/audio/mp3";
import { computeWaveformPeaks, readWavFormatInfo } from "@/audio/wav";
import { createId } from "@/core/ids";

export interface DecodedAudio {
  asset: Omit<AudioAsset, "id"> & { id?: string };
  samples: Float32Array;
  sampleRate: number;
  channelCount: number;
}

export class AudioDecodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AudioDecodeError";
  }
}

export async function decodeAudioFile(file: File): Promise<DecodedAudio> {
  if (!isSupportedAudioFile(file.name, file.type)) {
    throw new AudioDecodeError(
      "Unsupported audio format. Use MP3, WAV, or FLAC.",
    );
  }
  if (file.size <= 0) {
    throw new AudioDecodeError("The selected file is empty.");
  }
  if (file.size > MAX_AUDIO_BYTES) {
    throw new AudioDecodeError(
      "Audio files larger than 80 MB are not supported in this browser session.",
    );
  }

  const buffer = await file.arrayBuffer();
  const AudioContextCtor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextCtor) {
    throw new AudioDecodeError(
      "Web Audio API is not available in this browser.",
    );
  }

  const context = new AudioContextCtor();
  try {
    const decoded = await context.decodeAudioData(buffer.slice(0));
    if (decoded.duration > MAX_AUDIO_SECONDS) {
      throw new AudioDecodeError(
        "Songs longer than 12 minutes are not supported.",
      );
    }

    const channels = Array.from(
      { length: decoded.numberOfChannels },
      (_, index) => decoded.getChannelData(index),
    );
    const samples = mixToMono(channels);
    const format = detectAudioFormat(file.name, file.type);
    const wavFormat = format === "wav" ? readWavFormatInfo(buffer) : null;
    const mp3Format = format === "mp3" ? readMp3FormatInfo(buffer) : null;
    const fileSampleRate =
      wavFormat?.sampleRate || mp3Format?.sampleRate || decoded.sampleRate;
    const fileChannelCount =
      wavFormat?.channelCount ||
      mp3Format?.channelCount ||
      decoded.numberOfChannels;

    return {
      asset: {
        id: createId("audio"),
        fileName: file.name,
        mimeType: file.type || `audio/${format}`,
        format,
        byteSize: file.size,
        durationSeconds: decoded.duration,
        sampleRate: fileSampleRate,
        channelCount: fileChannelCount,
        waveformPeaks: computeWaveformPeaks(samples),
      },
      samples,
      sampleRate: decoded.sampleRate,
      channelCount: decoded.numberOfChannels,
    };
  } catch (error) {
    if (error instanceof AudioDecodeError) {
      throw error;
    }
    const format = detectAudioFormat(file.name, file.type);
    if (format === "flac") {
      throw new AudioDecodeError(
        "This browser could not decode the FLAC file. Try WAV or MP3, or a browser with FLAC support.",
      );
    }
    throw new AudioDecodeError(
      "The audio file could not be decoded. It may be corrupt or use an unsupported codec.",
    );
  } finally {
    await context.close();
  }
}
