export interface VadFrame {
  timeSeconds: number;
  probability: number;
}

interface OrtTensor {
  data: Float32Array | BigInt64Array;
}

interface OrtSession {
  run: (feeds: Record<string, unknown>) => Promise<Record<string, OrtTensor>>;
}

interface OrtModule {
  env: { wasm: { wasmPaths: string; numThreads: number } };
  InferenceSession: {
    create: (model: ArrayBuffer, options?: { executionProviders?: string[] }) => Promise<OrtSession>;
  };
  Tensor: new (type: string, data: Float32Array | BigInt64Array, dims: number[]) => unknown;
}

const SAMPLE_RATE = 16000;
const CHUNK = 512;
const CONTEXT = 64;

export async function runSileroVad(
  samples16k: Float32Array,
  modelBuffer: ArrayBuffer,
  wasmPaths = "/ort/",
  onProgress?: (progress: number) => void,
): Promise<VadFrame[]> {
  const ort = (await import("onnxruntime-web")) as unknown as OrtModule;
  ort.env.wasm.wasmPaths = wasmPaths;
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(modelBuffer, {
    executionProviders: ["wasm"],
  });

  let state: Float32Array = new Float32Array(2 * 1 * 128);
  let context: Float32Array = new Float32Array(CONTEXT);
  const frames: VadFrame[] = [];

  for (let start = 0; start < samples16k.length; start += CHUNK) {
    const chunk: Float32Array = new Float32Array(CONTEXT + CHUNK);
    chunk.set(context, 0);
    const available = Math.min(CHUNK, samples16k.length - start);
    chunk.set(samples16k.subarray(start, start + available), CONTEXT);
    context = new Float32Array(chunk.subarray(CHUNK));

    const feeds = {
      input: new ort.Tensor("float32", chunk, [1, CONTEXT + CHUNK]),
      state: new ort.Tensor("float32", state, [2, 1, 128]),
      sr: new ort.Tensor("int64", BigInt64Array.from([16000n]), []),
    };
    const output = await session.run(feeds);
    const probability = Number((output.output?.data as Float32Array | undefined)?.[0] ?? 0);
    const nextState = output.stateN?.data;
    if (nextState instanceof Float32Array) {
      state = new Float32Array(nextState);
    }
    frames.push({
      timeSeconds: start / SAMPLE_RATE,
      probability,
    });
    if (onProgress && frames.length % 48 === 0) {
      onProgress(Math.min(1, start / Math.max(1, samples16k.length)));
    }
  }

  return frames;
}
