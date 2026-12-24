# Third-party notices

Festival Lighting Studio bundles or depends on the following third-party software. This file is a convenience summary; the license texts shipped with each package remain authoritative.

## Runtime analysis assets

### Essentia.js

- Package: `essentia.js`
- License: AGPL-3.0
- Use: local BPM, beat, and onset analysis
- Notes: copied into `public/essentia` at install/build time

### ONNX Runtime Web

- Package: `onnxruntime-web`
- License: MIT
- Use: local Silero VAD inference
- Notes: copied into `public/ort` at install/build time

### Silero VAD

- Asset: `public/models/silero_vad_16k_op15.onnx`
- License: MIT
- Use: vocal activity detection
- Source: [snakers4/silero-vad](https://github.com/snakers4/silero-vad)

## Application libraries

| Package | License |
| --- | --- |
| Next.js | MIT |
| React / React DOM | MIT |
| Three.js | MIT |
| `@react-three/fiber` | MIT |
| `@react-three/drei` | MIT |
| Zustand | MIT |
| Dexie | Apache-2.0 |
| Lucide | ISC |
| Tailwind CSS | MIT |

Development-only tools such as TypeScript, ESLint, and Vitest keep their own licenses in `node_modules`.
