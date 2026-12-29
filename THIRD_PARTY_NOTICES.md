# Third-party notices

Festival Lighting Studio bundles or depends on the following third-party software. This file is a convenience summary; the license texts shipped with each package remain authoritative.

## Runtime analysis assets

### BeatNet ONNX (via `@jgorset/beatnet`)

- Package: `@jgorset/beatnet` (MIT TypeScript port)
- Model weights: BeatNet model 1 (CC-BY-4.0; see package `licenses/BeatNet-CC-BY-4.0.txt`)
- Preprocessing/DBN: madmom 0.16.1 algorithms (BSD-2-Clause; see package `licenses/madmom-BSD-2-Clause.txt`)
- Use: local beat and downbeat tracking
- Notes: ONNX file `public/models/beatnet.onnx` is downloaded at install/build time from the upstream BeatNet release

### ONNX Runtime Web

- Package: `onnxruntime-web`
- License: MIT
- Use: Silero VAD and BeatNet inference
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
| `@jgorset/beatnet` | MIT |