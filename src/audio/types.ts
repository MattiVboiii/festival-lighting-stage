export const AUDIO_ANALYSIS_VERSION = 5;

export type MusicGenre = "techno" | "edm" | "hardstyle" | "hiphop";

export type AudioFormat = "mp3" | "wav" | "flac" | "unknown";

export type ClassificationSource = "ml" | "heuristic-dsp";

export type SoundClass =
  | "kick"
  | "snare"
  | "hihat"
  | "bass"
  | "synth"
  | "vocal"
  | "riser"
  | "impact";

export type SongSectionKind =
  | "intro"
  | "verse"
  | "build-up"
  | "break"
  | "groove"
  | "fake-drop"
  | "drop"
  | "melodic"
  | "outro"
  | "unknown";

export interface AudioAsset {
  id: string;
  fileName: string;
  mimeType: string;
  format: AudioFormat;
  byteSize: number;
  durationSeconds: number;
  sampleRate: number;
  channelCount: number;
  waveformPeaks: number[];
}

export interface BeatEvent {
  timeSeconds: number;
  index: number;
  confidence: number;
}

export interface TransientEvent {
  timeSeconds: number;
  strength: number;
  kind: "onset" | "transient";
}

export interface SoundEvent {
  id: string;
  timeSeconds: number;
  durationSeconds: number;
  soundClass: SoundClass;
  confidence: number;
  source: ClassificationSource;
}

export interface VocalRegion {
  startSeconds: number;
  endSeconds: number;
  confidence: number;
  source: ClassificationSource;
}

export interface SongSection {
  id: string;
  kind: SongSectionKind;
  startSeconds: number;
  endSeconds: number;
  confidence: number;
  labelSource: "detected" | "manual";
}

export interface EnergyCurve {
  hopSeconds: number;
  values: number[];
}

export interface FrequencyDistribution {
  bandsHz: Array<{ low: number; high: number; label: string }>;
  values: number[];
}

export interface BeatGrid {
  bpm: number;
  originSeconds: number;
  intervalSeconds: number;
}

export interface ClassificationCapability {
  soundClass: SoundClass;
  source: ClassificationSource;
  available: boolean;
  detail: string;
}

export interface AudioAnalysis {
  version: number;
  analyzedAt: string;
  durationSeconds: number;
  sampleRate: number;
  engine: {
    rhythm: "beatnet-onnx" | "dsp-fallback";
    features: "dsp";
    vocals: "silero-vad" | "heuristic-dsp" | "unavailable";
  };
  bpm: number;
  bpmConfidence: number;
  beats: BeatEvent[];
  beatGrid: BeatGrid;
  onsets: TransientEvent[];
  transients: TransientEvent[];
  rmsEnergy: EnergyCurve;
  spectralEnergy: EnergyCurve;
  lowFrequencyEnergy: EnergyCurve;
  spectralFlux: EnergyCurve;
  frequencyDistribution: FrequencyDistribution;
  dynamicIntensity: EnergyCurve;
  soundEvents: SoundEvent[];
  vocalRegions: VocalRegion[];
  sections: SongSection[];
  musicGenre: MusicGenre;
  classificationCapabilities: ClassificationCapability[];
  notes: string[];
}

export interface RhythmEstimate {
  bpm: number;
  bpmConfidence: number;
  beats: number[];
  /** Bar-downbeat times when provided by BeatNet ONNX rhythm tracking. */
  downbeats?: number[];
  onsets: number[];
  engine: "beatnet-onnx" | "dsp-fallback";
}
