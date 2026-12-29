import type { BarFeatures } from "@/audio/analysis/bars";

function barVectors(bars: BarFeatures[]): number[][] {
  return bars.map((bar) => [
    bar.rms,
    bar.low,
    bar.lowMid,
    bar.high,
    bar.flux,
    bar.onset,
    bar.vocal,
  ]);
}

function zScoreColumns(vectors: number[][]): number[][] {
  if (vectors.length === 0) {
    return [];
  }
  const dims = vectors[0]?.length ?? 0;
  const means = new Array(dims).fill(0);
  const stds = new Array(dims).fill(0);
  for (const row of vectors) {
    for (let dim = 0; dim < dims; dim += 1) {
      means[dim] += row[dim] ?? 0;
    }
  }
  for (let dim = 0; dim < dims; dim += 1) {
    means[dim] /= vectors.length;
  }
  for (const row of vectors) {
    for (let dim = 0; dim < dims; dim += 1) {
      const delta = (row[dim] ?? 0) - (means[dim] ?? 0);
      stds[dim] += delta * delta;
    }
  }
  for (let dim = 0; dim < dims; dim += 1) {
    stds[dim] = Math.sqrt(stds[dim] / vectors.length) + 1e-6;
  }
  return vectors.map((row) =>
    row.map((value, dim) => (value - (means[dim] ?? 0)) / (stds[dim] ?? 1)),
  );
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let index = 0; index < a.length; index += 1) {
    const av = a[index] ?? 0;
    const bv = b[index] ?? 0;
    dot += av * bv;
    na += av * av;
    nb += bv * bv;
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom > 1e-9 ? dot / denom : 0;
}

function selfSimilarityMatrix(vectors: number[][]): Float32Array {
  const n = vectors.length;
  const ssm = new Float32Array(n * n);
  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col < n; col += 1) {
      ssm[row * n + col] = cosineSimilarity(
        vectors[row] ?? [],
        vectors[col] ?? [],
      );
    }
  }
  return ssm;
}

function checkerboardKernel(size: number): Float32Array {
  const kernel = new Float32Array(size * size);
  const half = Math.floor(size / 2);
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const sign =
        (row < half && col < half) || (row >= half && col >= half) ? -1 : 1;
      kernel[row * size + col] = sign;
    }
  }
  return kernel;
}

/**
 * MSAF-style checkerboard novelty on a bar-feature SSM (Fujishima checkerboard kernel).
 */
export function checkerboardNoveltyScores(
  bars: BarFeatures[],
  kernelBars = 16,
): number[] {
  if (bars.length < kernelBars + 2) {
    return bars.map(() => 0);
  }
  const kernelSize = Math.min(
    kernelBars,
    Math.max(8, Math.floor(bars.length / 5)),
  );
  if (bars.length < kernelSize + 2) {
    return bars.map(() => 0);
  }

  const vectors = zScoreColumns(barVectors(bars));
  const n = vectors.length;
  const ssm = selfSimilarityMatrix(vectors);
  const kernel = checkerboardKernel(kernelSize);
  const novelty = new Array(n).fill(0);

  for (let start = 0; start <= n - kernelSize; start += 1) {
    let score = 0;
    for (let row = 0; row < kernelSize; row += 1) {
      for (let col = 0; col < kernelSize; col += 1) {
        const i = start + row;
        const j = start + col;
        score +=
          (ssm[i * n + j] ?? 0) * (kernel[row * kernelSize + col] ?? 0);
      }
    }
    const center = start + Math.floor(kernelSize / 2);
    novelty[center] = Math.max(novelty[center] ?? 0, score);
  }

  return novelty;
}