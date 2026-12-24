/* global EssentiaWASM, Essentia */
if (typeof document === "undefined") {
  self.document = {
    currentScript: {
      src: self.location.origin + "/essentia/essentia-wasm.web.js",
    },
  };
}

importScripts(
  "/essentia/essentia-wasm.web.js",
  "/essentia/essentia.js-core.js",
);

let essentiaPromise = null;

function loadEssentia() {
  if (!essentiaPromise) {
    essentiaPromise = EssentiaWASM({
      locateFile: (path) => "/essentia/" + path,
    }).then((wasm) => new Essentia(wasm));
  }
  return essentiaPromise;
}

function resampleLinear(samples, sourceRate, targetRate) {
  if (sourceRate === targetRate) {
    return samples;
  }
  if (sourceRate <= 0 || targetRate <= 0 || samples.length === 0) {
    return new Float32Array();
  }

  const ratio = sourceRate / targetRate;
  const outputLength = Math.max(1, Math.round(samples.length / ratio));
  const output = new Float32Array(outputLength);

  for (let index = 0; index < outputLength; index += 1) {
    const sourceIndex = index * ratio;
    const left = Math.floor(sourceIndex);
    const right = Math.min(samples.length - 1, left + 1);
    const fraction = sourceIndex - left;
    const a = samples[left] || 0;
    const b = samples[right] || 0;
    output[index] = a + (b - a) * fraction;
  }

  return output;
}

self.onmessage = async (event) => {
  const data = event.data;
  if (data && data.type === "ping") {
    self.postMessage({ type: "pong", requestId: data.requestId });
    return;
  }
  if (!data || data.type !== "rhythm") {
    return;
  }

  try {
    const essentia = await loadEssentia();
    const targetSampleRate = data.targetSampleRate || 44100;
    const samples = resampleLinear(
      data.samples,
      data.sampleRate || targetSampleRate,
      targetSampleRate,
    );
    const signal = essentia.arrayToVector(samples);
    const rhythm = essentia.RhythmExtractor2013(
      signal,
      208,
      "multifeature",
      40,
    );
    const onsets = essentia.OnsetRate(signal);
    const result = {
      type: "rhythm",
      requestId: data.requestId,
      bpm: rhythm.bpm,
      bpmConfidence: rhythm.confidence,
      beats: Array.from(essentia.vectorToArray(rhythm.ticks)),
      onsets: Array.from(essentia.vectorToArray(onsets.onsets)),
      engine: "essentia.js",
    };
    signal.delete();
    self.postMessage(result);
  } catch (error) {
    self.postMessage({
      type: "error",
      requestId: data.requestId,
      message:
        error instanceof Error
          ? error.message
          : "Essentia rhythm analysis failed.",
    });
  }
};
