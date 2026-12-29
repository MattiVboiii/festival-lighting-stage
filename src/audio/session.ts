import {
  analyzeSongLocally,
  cancelSongAnalysis,
} from "@/audio/analysis/runAnalysis";
import { decodeAudioFile } from "@/audio/decode";
import {
  disposePlaybackEngine,
  getPlaybackEngine,
} from "@/audio/playback/engine";
import type { AudioAsset } from "@/audio/types";
import {
  generateProjectShow,
  setProjectAnalysis,
  setProjectAudio,
} from "@/core/project/showMutations";
import {
  DEFAULT_SHOW_SETTINGS,
  type ShowGenerationSettings,
} from "@/lighting/show/types";
import { useAnalysisStore } from "@/state/analysisStore";
import { usePlaybackStore } from "@/state/playbackStore";
import { useProjectStore } from "@/state/projectStore";
import { loadProjectAudio, saveAudioAsset } from "@/storage/audioRepository";

let decodedSamples: Float32Array | null = null;
let decodedSampleRate = 44100;

export function getDecodedAudio(): {
  samples: Float32Array;
  sampleRate: number;
} | null {
  if (!decodedSamples) {
    return null;
  }
  return { samples: decodedSamples, sampleRate: decodedSampleRate };
}

async function attachPlayback(blob: Blob): Promise<void> {
  const engine = getPlaybackEngine();
  const duration = await engine.loadBlob(blob);
  engine.setVolume(usePlaybackStore.getState().volume);
  usePlaybackStore.getState().setDuration(duration);
  usePlaybackStore.getState().setCurrentTime(0);
  usePlaybackStore.getState().setStatus("ready");
}

export async function restoreProjectAudio(
  projectId: string,
  audio: AudioAsset | null,
): Promise<void> {
  decodedSamples = null;
  disposePlaybackEngine();
  usePlaybackStore.getState().reset();
  useAnalysisStore.getState().reset();

  if (!audio) {
    return;
  }

  const record = await loadProjectAudio(projectId);
  if (!record) {
    useAnalysisStore
      .getState()
      .setError("Saved audio for this project could not be found.");
    return;
  }

  const file = new File([record.blob], record.fileName, {
    type: record.mimeType,
  });
  const decoded = await decodeAudioFile(file);
  decodedSamples = decoded.samples;
  decodedSampleRate = decoded.sampleRate;
  const restoredProject = useProjectStore.getState().project;
  if (restoredProject?.audio) {
    useProjectStore.setState({
      project: {
        ...restoredProject,
        audio: {
          ...restoredProject.audio,
          sampleRate: decoded.asset.sampleRate,
          channelCount: decoded.asset.channelCount,
          durationSeconds: decoded.asset.durationSeconds,
        },
      },
    });
  }
  await attachPlayback(record.blob);
  useAnalysisStore
    .getState()
    .setStatus(useProjectStore.getState().project?.analysis ? "ready" : "idle");
  if (useProjectStore.getState().project?.show.generated) {
    usePlaybackStore.getState().setShowPreviewEnabled(true);
  }
}

export async function importSongFile(file: File): Promise<void> {
  const project = useProjectStore.getState().project;
  if (!project) {
    return;
  }

  useAnalysisStore.getState().setStatus("decoding", "Decoding audio locally");
  try {
    const decoded = await decodeAudioFile(file);
    const asset: AudioAsset = {
      id: decoded.asset.id ?? crypto.randomUUID(),
      fileName: decoded.asset.fileName,
      mimeType: decoded.asset.mimeType,
      format: decoded.asset.format,
      byteSize: decoded.asset.byteSize,
      durationSeconds: decoded.asset.durationSeconds,
      sampleRate: decoded.asset.sampleRate,
      channelCount: decoded.asset.channelCount,
      waveformPeaks: decoded.asset.waveformPeaks,
    };

    await saveAudioAsset({
      id: asset.id,
      projectId: project.id,
      fileName: asset.fileName,
      mimeType: asset.mimeType,
      byteSize: asset.byteSize,
      blob: file,
    });

    decodedSamples = decoded.samples;
    decodedSampleRate = decoded.sampleRate;
    useProjectStore
      .getState()
      .apply((current) => setProjectAudio(current, asset));
    await attachPlayback(file);
    useAnalysisStore
      .getState()
      .setStatus("idle", "Song loaded. Analyze to detect structure.");
  } catch (error) {
    useAnalysisStore
      .getState()
      .setError(
        error instanceof Error ? error.message : "Audio import failed.",
      );
  }
}

export async function analyzeCurrentSong(): Promise<void> {
  const decoded = getDecodedAudio();
  if (!decoded) {
    useAnalysisStore.getState().setError("Load a song before analyzing.");
    return;
  }

  useAnalysisStore.getState().setProgress(0.02, "Starting local analysis");
  try {
    const analysis = await analyzeSongLocally(
      decoded.samples,
      decoded.sampleRate,
      (progress) => {
        useAnalysisStore
          .getState()
          .setProgress(progress.progress, progress.message);
      },
    );
    useProjectStore
      .getState()
      .apply((current) => setProjectAnalysis(current, analysis));
    useAnalysisStore.getState().setStatus("ready", "Analysis complete");
    usePlaybackStore.getState().setShowPreviewEnabled(false);
  } catch (error) {
    const cancelled =
      error instanceof DOMException && error.name === "AbortError";
    useAnalysisStore
      .getState()
      .setError(
        cancelled
          ? "Analysis cancelled."
          : error instanceof Error
            ? error.message
            : "Analysis failed.",
      );
  }
}

export function cancelCurrentAnalysis(): void {
  cancelSongAnalysis();
  useAnalysisStore.getState().setError("Analysis cancelled.");
}

export function generateShowFromAnalysis(seed?: number): void {
  const project = useProjectStore.getState().project;
  if (!project?.analysis) {
    useAnalysisStore
      .getState()
      .setError("Analyze the song before generating a show.");
    return;
  }

  const settings: ShowGenerationSettings = {
    ...DEFAULT_SHOW_SETTINGS,
    ...(project.show.generated?.settings ?? {}),
    seed:
      seed ??
      project.show.generated?.settings.seed ??
      DEFAULT_SHOW_SETTINGS.seed,
  };

  useProjectStore
    .getState()
    .apply((current) => generateProjectShow(current, settings));
  usePlaybackStore.getState().setShowPreviewEnabled(true);
}

export async function playShow(): Promise<void> {
  const engine = getPlaybackEngine();
  await engine.play();
  usePlaybackStore.getState().setStatus("playing");
}

export function pauseShow(): void {
  getPlaybackEngine().pause();
  usePlaybackStore.getState().setStatus("paused");
  usePlaybackStore.getState().setCurrentTime(getPlaybackEngine().currentTime);
}

export function seekShow(timeSeconds: number): void {
  const engine = getPlaybackEngine();
  engine.seek(timeSeconds);
  usePlaybackStore.getState().setCurrentTime(engine.currentTime);
  const project = useProjectStore.getState().project;
  if (
    project?.show.generated &&
    usePlaybackStore.getState().showPreviewEnabled
  ) {
    // Live fixture states are refreshed by ShowClock from the audio clock.
  }
}

export function setShowVolume(volume: number): void {
  getPlaybackEngine().setVolume(volume);
  usePlaybackStore.getState().setVolume(volume);
}

export function disposeMusicSession(): void {
  decodedSamples = null;
  disposePlaybackEngine();
  usePlaybackStore.getState().reset();
  useAnalysisStore.getState().reset();
}
