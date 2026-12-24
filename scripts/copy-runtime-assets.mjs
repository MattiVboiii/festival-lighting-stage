import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function copy(from, to) {
  mkdirSync(path.dirname(to), { recursive: true });
  copyFileSync(from, to);
}

copy(
  path.join(root, "node_modules/essentia.js/dist/essentia-wasm.web.js"),
  path.join(root, "public/essentia/essentia-wasm.web.js"),
);
copy(
  path.join(root, "node_modules/essentia.js/dist/essentia-wasm.web.wasm"),
  path.join(root, "public/essentia/essentia-wasm.web.wasm"),
);
copy(
  path.join(root, "node_modules/essentia.js/dist/essentia.js-core.js"),
  path.join(root, "public/essentia/essentia.js-core.js"),
);
for (const fileName of [
  "ort-wasm-simd-threaded.wasm",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.jsep.wasm",
  "ort-wasm-simd-threaded.jsep.mjs",
  "ort-wasm-simd-threaded.asyncify.wasm",
  "ort-wasm-simd-threaded.asyncify.mjs",
  "ort-wasm-simd-threaded.jspi.wasm",
  "ort-wasm-simd-threaded.jspi.mjs",
]) {
  copy(
    path.join(root, "node_modules/onnxruntime-web/dist", fileName),
    path.join(root, "public/ort", fileName),
  );
}

console.log("Copied local audio analysis runtime assets.");
