# Festival Lighting Studio

Local-first 3D festival lighting editor with music analysis and automatic show generation.

**Status:** public beta. The core workflow works. Manual timeline editing, project export, video render, and DMX output are not included yet.

## What you can do

1. Create a project from the outdoor EDM mainstage, the warehouse rave hall, or the Rotterdam dock hall.
2. Inspect the stage in the 3D viewport.
3. Upload an MP3, WAV, or FLAC file. Audio stays on this device.
4. Analyze the song locally.
5. Review beats, energy, kicks, vocals, and song sections. Drag section edges to correct boundaries.
6. Generate a lighting show and preview it in the viewport.
7. Pause, seek, regenerate with a new seed, adjust intensity, movement, and strobe amount, and export a fixture cue sheet.
8. Reload the project later from this browser. The song, analysis, and generated show restore from IndexedDB.

## Safety

Show preview can flash strobes, blinders, lasers, and high-contrast beams. Do not use the preview if you have photosensitive epilepsy or are sensitive to flashing lights. This software is a visualization tool, not a certified laser-safety or live-show control system.

## Privacy

Projects, songs, and analysis are stored in this browser. There are no accounts and no cloud processing. Clearing site data deletes local projects. See the in-app Privacy page for details.

## Requirements

- A current desktop version of Chrome, Edge, or Firefox
- WebGL, IndexedDB, and WebAssembly
- Node.js 24 or newer and npm, if you run the app from source

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Set `NEXT_PUBLIC_SITE_URL` to the public origin when you deploy, so social previews resolve against the live site.

`npm install` copies the local Essentia.js and ONNX Runtime WASM files into `public/`.

## Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm run start      # serve the production build
npm run lint       # ESLint
npm run typecheck  # TypeScript
npm test           # Vitest
```

## Local analysis benchmark

To compare BPM, genre, and section labels on your own songs (without committing audio), add files under `benchmark-tracks/` at the repo root. That folder is gitignored.

```bash
npx tsx scripts/benchmark-analysis.mts
```

You can also set `BENCHMARK_TRACKS` or pass file or directory paths as arguments. The script prints one JSON line per track.

## Analysis notes

- BPM and beats use Essentia.js when the worker loads.
- Energy, transients, and most sound labels use local DSP.
- Vocal regions use the bundled Silero VAD ONNX model when available.
- Analysis and generated shows can be imperfect during the beta.

## License

This project is licensed under the GNU Affero General Public License v3.0 or later. Essentia.js is AGPL-3.0, so public distribution of this application follows that license. See `LICENSE` and `THIRD_PARTY_NOTICES.md`.

If you run a modified version on a public server, the AGPL requires offering the corresponding source to users of that server.

See `PROJECT_SPEC.md` for the product specification and `ARCHITECTURE.md` for the implemented structure.
