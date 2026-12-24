import type { AudioFormat } from "@/audio/types";

export const MAX_AUDIO_BYTES = 80 * 1024 * 1024;
export const MAX_AUDIO_SECONDS = 12 * 60;
export const ANALYSIS_SAMPLE_RATE = 44100;

const EXTENSIONS: Record<string, AudioFormat> = {
  mp3: "mp3",
  wav: "wav",
  wave: "wav",
  flac: "flac",
};

export function detectAudioFormat(fileName: string, mimeType: string): AudioFormat {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (EXTENSIONS[extension]) {
    return EXTENSIONS[extension];
  }
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) {
    return "mp3";
  }
  if (mimeType.includes("wav")) {
    return "wav";
  }
  if (mimeType.includes("flac")) {
    return "flac";
  }
  return "unknown";
}

export function isSupportedAudioFile(fileName: string, mimeType: string): boolean {
  return detectAudioFormat(fileName, mimeType) !== "unknown";
}

export function formatBytes(byteSize: number): string {
  if (byteSize < 1024) {
    return `${byteSize} B`;
  }
  if (byteSize < 1024 * 1024) {
    return `${(byteSize / 1024).toFixed(1)} KB`;
  }
  return `${(byteSize / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "00:00.000";
  }
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const millis = Math.floor((rest - whole) * 1000);
  return `${String(minutes).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}
