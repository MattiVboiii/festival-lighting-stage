# Festival Lighting Studio

Local-first 3D festival lighting editor with music analysis and automatic show generation.

## Requirements

- Node.js 24 or newer
- npm

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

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

## Workflow

1. Create a project from the dashboard using Template 1 or the warehouse rave scene.
2. Inspect the stage or hall in the viewport.
3. Upload an MP3, WAV, or FLAC file in the music panel. Audio stays on this device.
4. Analyze the song locally.
5. Review beats, energy, kicks, vocals, and song sections. Drag section edges to correct boundaries.
6. Generate a lighting show and preview it in the 3D viewport.
7. Pause, seek, regenerate with a new seed, and adjust intensity.
8. Save or reload the project. The song, analysis, and generated show restore from IndexedDB.

## Analysis notes

- BPM and beats use Essentia.js when the worker loads.
- Energy, transients, and most sound labels use local DSP.
- Vocal regions use the bundled Silero VAD ONNX model when available.
- Essentia.js is AGPL-3.0. Review licensing before commercial distribution.

See `PROJECT_SPEC.md` for the product specification and `ARCHITECTURE.md` for the implemented structure.
