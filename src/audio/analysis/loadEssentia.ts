import { rhythmFromEssentia } from "@/audio/analysis/essentiaRhythm";
import type { RhythmEstimate } from "@/audio/types";

interface BrowserEssentiaHost {
  EssentiaWASM?: (options?: {
    locateFile?: (path: string) => string;
  }) => Promise<unknown>;
  Essentia?: new (wasm: unknown) => Parameters<typeof rhythmFromEssentia>[0];
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-fls-src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.flsSrc = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.appendChild(script);
  });
}

export async function estimateRhythmOnMainThread(
  samples: Float32Array,
): Promise<RhythmEstimate> {
  await loadScript("/essentia/essentia-wasm.web.js");
  await loadScript("/essentia/essentia.js-core.js");
  const host = window as Window & BrowserEssentiaHost;
  if (!host.EssentiaWASM || !host.Essentia) {
    throw new Error("Essentia.js did not initialize.");
  }
  const wasm = await host.EssentiaWASM({
    locateFile: (path) => `/essentia/${path}`,
  });
  const essentia = new host.Essentia(wasm);
  return rhythmFromEssentia(essentia, samples);
}
