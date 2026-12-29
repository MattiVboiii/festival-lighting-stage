/**
 * Local show-generation benchmark (no audio in git).
 *
 *   npx tsx scripts/benchmark-show.mts
 *   BENCHMARK_TRACKS=/path/to/songs npx tsx scripts/benchmark-show.mts
 */

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { analyzePcm } from "../src/audio/analysis/analyzePcm.ts";
import {
  estimateRhythmWithBeatNet,
  installBeatNetFileFetchPolyfill,
} from "../src/audio/analysis/beatRhythm.ts";
import { decodeWavPcm } from "../src/audio/wav.ts";
import { createLightingProject } from "../src/core/project/createProject.ts";
import { generateLightingShow } from "../src/lighting/show/generate.ts";
import { evaluateShowQuality } from "../src/lighting/show/score/quality.ts";
import { DEFAULT_SHOW_SETTINGS } from "../src/lighting/show/types.ts";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_BENCH_DIR = join(REPO_ROOT, "benchmark-tracks");
const AUDIO_EXTENSIONS = new Set([".mp3", ".wav", ".flac", ".ogg", ".m4a"]);

function isAudioFile(path: string): boolean {
  return AUDIO_EXTENSIONS.has(extname(path).toLowerCase());
}

function collectAudioFiles(root: string, into: string[] = []): string[] {
  const absolute = resolve(root);
  if (!existsSync(absolute)) {
    return into;
  }
  const stat = statSync(absolute);
  if (stat.isFile()) {
    if (isAudioFile(absolute)) {
      into.push(absolute);
    }
    return into;
  }
  if (!stat.isDirectory()) {
    return into;
  }
  for (const entry of readdirSync(absolute, { withFileTypes: true })) {
    const full = join(absolute, entry.name);
    if (entry.isDirectory()) {
      collectAudioFiles(full, into);
    } else if (entry.isFile() && isAudioFile(full)) {
      into.push(full);
    }
  }
  return into;
}

function resolveScanRoots(): string[] {
  const cli = process.argv.slice(2).filter((arg) => !arg.startsWith("-"));
  if (cli.length > 0) {
    return cli.map((arg) => resolve(arg));
  }
  const fromEnv = process.env.BENCHMARK_TRACKS?.trim();
  if (fromEnv) {
    return [resolve(fromEnv)];
  }
  return [DEFAULT_BENCH_DIR];
}

function decodeViaFfmpeg(path: string): { samples: Float32Array; sampleRate: number } {
  const wavPath = `${path}.pcm.wav`;
  const result = spawnSync(
    "ffmpeg",
    ["-y", "-i", path, "-ac", "1", "-ar", "44100", "-f", "wav", wavPath],
    { stdio: "pipe" },
  );
  if (result.status !== 0) {
    throw new Error(`ffmpeg failed for ${path}`);
  }
  const decoded = decodeWavPcm(readFileSync(wavPath).buffer);
  return { samples: decoded.samples, sampleRate: decoded.sampleRate };
}

function decodeAudio(path: string): { samples: Float32Array; sampleRate: number } {
  if (extname(path).toLowerCase() === ".wav") {
    try {
      const decoded = decodeWavPcm(readFileSync(path).buffer);
      return { samples: decoded.samples, sampleRate: decoded.sampleRate };
    } catch {
      return decodeViaFfmpeg(path);
    }
  }
  return decodeViaFfmpeg(path);
}

async function main() {
  const files = resolveScanRoots().flatMap((root) =>
    collectAudioFiles(root).map((path) => ({
      path,
      label: relative(root, path) || basename(path),
    })),
  );
  files.sort((a, b) => a.label.localeCompare(b.label));
  if (files.length === 0) {
    console.error("No audio files found. Put local songs in benchmark-tracks/.");
    process.exit(0);
  }

  installBeatNetFileFetchPolyfill();
  const modelUrl = pathToFileURL(
    resolve(REPO_ROOT, "public/models/beatnet.onnx"),
  ).href;
  const wasmPaths = resolve(REPO_ROOT, "public/ort/") + "/";
  const project = createLightingProject("Show Benchmark");

  for (const track of files) {
    const { samples, sampleRate } = decodeAudio(track.path);
    const rhythm = await estimateRhythmWithBeatNet({
      samples,
      sampleRate,
      modelUrl,
      wasmPaths,
    });
    const analysis = analyzePcm({ samples, sampleRate, rhythm });
    const show = generateLightingShow({
      analysis,
      fixtures: project.fixtures,
      groups: project.groups,
      settings: { ...DEFAULT_SHOW_SETTINGS, seed: 21 },
    });
    const quality = evaluateShowQuality(show, project.fixtures);
    console.log(
      JSON.stringify({
        track: track.label,
        bpm: Number(analysis.bpm.toFixed(2)),
        genre: analysis.musicGenre,
        fingerprint: show.songFingerprint,
        phrases: show.phrases?.length ?? 0,
        effects: show.effects.length,
        quality,
      }),
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
