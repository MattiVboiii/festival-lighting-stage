/**
 * Local multi-genre analysis benchmark (no audio in git).
 *
 * Put test songs in `benchmark-tracks/` at the repo root (gitignored), or set
 * `BENCHMARK_TRACKS` / pass file or directory paths as CLI arguments.
 *
 *   npx tsx scripts/benchmark-analysis.mts
 *   BENCHMARK_TRACKS=/path/to/songs npx tsx scripts/benchmark-analysis.mts
 *   npx tsx scripts/benchmark-analysis.mts benchmark-tracks/edm
 */

import { spawnSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";
import { analyzePcm } from "../src/audio/analysis/analyzePcm.ts";
import {
  estimateRhythmWithBeatNet,
  installBeatNetFileFetchPolyfill,
} from "../src/audio/analysis/beatRhythm.ts";
import { decodeWavPcm } from "../src/audio/wav.ts";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_BENCH_DIR = join(REPO_ROOT, "benchmark-tracks");

const AUDIO_EXTENSIONS = new Set([
  ".mp3",
  ".wav",
  ".flac",
  ".ogg",
  ".m4a",
]);

function isAudioFile(path: string): boolean {
  const base = basename(path).toLowerCase();
  if (base.endsWith(".pcm.wav")) {
    return false;
  }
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

function labelForFile(filePath: string, scanRoot: string): string {
  const rel = relative(scanRoot, filePath);
  const withoutExt = rel.replace(/\.[^.]+$/, "");
  return withoutExt.split(/[/\\]/).join("/");
}

function resolveScanRoots(): { roots: string[]; displayRoot: string } {
  const cli = process.argv.slice(2).filter((arg) => !arg.startsWith("-"));
  if (cli.length > 0) {
    const roots = cli.map((arg) => resolve(arg));
    return { roots, displayRoot: roots.join(", ") };
  }
  const fromEnv = process.env.BENCHMARK_TRACKS?.trim();
  if (fromEnv) {
    const root = resolve(fromEnv);
    return { roots: [root], displayRoot: root };
  }
  return { roots: [DEFAULT_BENCH_DIR], displayRoot: DEFAULT_BENCH_DIR };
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

function printUsageHint(missingDir: boolean, scanned: string): void {
  if (missingDir) {
    console.error(
      `Benchmark folder not found: ${DEFAULT_BENCH_DIR}`,
    );
  } else {
    console.error(`No audio files found under: ${scanned}`);
  }
  console.error("");
  console.error(
    "Place local test songs in benchmark-tracks/ at the repo root (MP3, WAV, FLAC, OGG, M4A).",
  );
  console.error("That directory is gitignored and is never committed.");
  console.error("");
  console.error("Run:");
  console.error("  npx tsx scripts/benchmark-analysis.mts");
  console.error("  BENCHMARK_TRACKS=/path/to/songs npx tsx scripts/benchmark-analysis.mts");
  console.error("  npx tsx scripts/benchmark-analysis.mts /path/to/file-or-folder");
}

async function main() {
  const { roots, displayRoot } = resolveScanRoots();
  const files: Array<{ label: string; path: string }> = [];
  const usingDefaultOnly =
    roots.length === 1 && resolve(roots[0]!) === DEFAULT_BENCH_DIR;

  for (const root of roots) {
    const batch = collectAudioFiles(root);
    const scanRoot = statSync(root).isFile() ? dirname(root) : root;
    for (const filePath of batch) {
      files.push({
        path: filePath,
        label: labelForFile(filePath, scanRoot),
      });
    }
  }

  files.sort((a, b) => a.label.localeCompare(b.label));

  if (files.length === 0) {
    printUsageHint(usingDefaultOnly && !existsSync(DEFAULT_BENCH_DIR), displayRoot);
    process.exit(0);
  }

  installBeatNetFileFetchPolyfill();
  const modelUrl = pathToFileURL(
    resolve(REPO_ROOT, "public/models/beatnet.onnx"),
  ).href;
  const wasmPaths = resolve(REPO_ROOT, "public/ort/") + "/";

  for (const track of files) {
    const { samples, sampleRate } = decodeAudio(track.path);
    const rhythm = await estimateRhythmWithBeatNet({
      samples,
      sampleRate,
      modelUrl,
      wasmPaths,
    });
    const analysis = analyzePcm({ samples, sampleRate, rhythm });
    const drops = analysis.sections
      .filter((section) => section.kind === "drop")
      .map((section) => ({
        start: section.startSeconds.toFixed(1),
        end: section.endSeconds.toFixed(1),
      }));
    console.log(
      JSON.stringify({
        track: track.label,
        file: basename(track.path),
        bpm: Number(analysis.bpm.toFixed(2)),
        genre: analysis.musicGenre,
        drops,
        sections: analysis.sections.map((section) => ({
          kind: section.kind,
          start: Number(section.startSeconds.toFixed(1)),
          end: Number(section.endSeconds.toFixed(1)),
        })),
      }),
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});