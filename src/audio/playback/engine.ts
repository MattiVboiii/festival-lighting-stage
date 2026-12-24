export class AudioPlaybackEngine {
  private audio: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private volume = 0.85;

  async loadBlob(blob: Blob): Promise<number> {
    this.dispose();
    this.objectUrl = URL.createObjectURL(blob);
    const audio = new Audio(this.objectUrl);
    audio.preload = "auto";
    audio.volume = this.volume;
    this.audio = audio;

    await new Promise<void>((resolve, reject) => {
      const onReady = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error("Audio playback could not be initialized."));
      };
      const cleanup = () => {
        audio.removeEventListener("loadedmetadata", onReady);
        audio.removeEventListener("error", onError);
      };
      audio.addEventListener("loadedmetadata", onReady);
      audio.addEventListener("error", onError);
    });

    return audio.duration;
  }

  get currentTime(): number {
    return this.audio?.currentTime ?? 0;
  }

  get duration(): number {
    return this.audio?.duration ?? 0;
  }

  get paused(): boolean {
    return this.audio?.paused ?? true;
  }

  async play(): Promise<void> {
    if (!this.audio) {
      return;
    }
    await this.audio.play();
  }

  pause(): void {
    this.audio?.pause();
  }

  seek(timeSeconds: number): void {
    if (!this.audio) {
      return;
    }
    const duration = Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
    this.audio.currentTime = Math.max(0, Math.min(duration, timeSeconds));
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.audio) {
      this.audio.volume = this.volume;
    }
  }

  dispose(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.src = "";
      this.audio = null;
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}

let engine: AudioPlaybackEngine | null = null;

export function getPlaybackEngine(): AudioPlaybackEngine {
  if (!engine) {
    engine = new AudioPlaybackEngine();
  }
  return engine;
}

export function disposePlaybackEngine(): void {
  engine?.dispose();
  engine = null;
}
