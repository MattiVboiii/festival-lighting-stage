import { copyFileSync, createWriteStream, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";
import { get } from "node:https";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const BEATNET_MODEL_URL =
  "https://github.com/jgorset/beatnet/releases/download/v1.0.0/beatnet.onnx";

function copy(from, to) {
  mkdirSync(path.dirname(to), { recursive: true });
  copyFileSync(from, to);
}

async function download(url, destination) {
  mkdirSync(path.dirname(destination), { recursive: true });
  await new Promise((resolve, reject) => {
    get(url, (response) => {
      if (
        response.statusCode &&
        response.statusCode >= 300 &&
        response.statusCode < 400 &&
        response.headers.location
      ) {
        download(response.headers.location, destination).then(resolve, reject);
        return;
      }
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download ${url}: HTTP ${response.statusCode}`));
        return;
      }
      pipeline(response, createWriteStream(destination)).then(resolve, reject);
    }).on("error", reject);
  });
}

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

const beatnetDestination = path.join(root, "public/models/beatnet.onnx");
if (!existsSync(beatnetDestination)) {
  await download(BEATNET_MODEL_URL, beatnetDestination);
}

console.log("Copied local audio analysis runtime assets.");