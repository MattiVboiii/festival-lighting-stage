import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { analyzePcm } from "../src/audio/analysis/analyzePcm.ts";
import { rhythmFromEssentia } from "../src/audio/analysis/essentiaRhythm.ts";
import { decodeWavPcm } from "../src/audio/wav.ts";

const benchRoot = process.env.BENCHMARK_TRACKS ?? "/tmp/festival-bench";

function decodeMp3(path: string): { samples: Float32Array; sampleRate: number } {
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

async function main() {
  const { Essentia, EssentiaWASM } = await import("essentia.js");
  const essentia = new Essentia(EssentiaWASM);

  const tracks: Array<{ label: string; path: string }> = [
    { label: "techno-slow-burn", path: join(benchRoot, "techno-edm/jamendo-383254.mp3") },
    { label: "techno-rest-assured", path: join(benchRoot, "techno-edm/jamendo-404705.mp3") },
    { label: "edm-bounce", path: join(benchRoot, "techno-edm/jamendo-339996.mp3") },
    { label: "edm-pyramids", path: join(benchRoot, "techno-edm/jamendo-368257.mp3") },
    { label: "hardstyle-aggressive", path: join(benchRoot, "hardstyle-hiphop/jamendo-246045.mp3") },
    { label: "hardstyle-night", path: join(benchRoot, "hardstyle-hiphop/jamendo-145590.mp3") },
    { label: "hiphop-pkf", path: join(benchRoot, "hardstyle-hiphop/jamendo-308995.mp3") },
    { label: "hiphop-migos-type", path: join(benchRoot, "hardstyle-hiphop/jamendo-371447.mp3") },
    { label: "reference-hard-techno", path: join(benchRoot, "reference/reference-track.mp3") },
  ];

  for (const track of tracks) {
    const { samples, sampleRate } = decodeMp3(track.path);
    const rhythm = rhythmFromEssentia(essentia, samples);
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