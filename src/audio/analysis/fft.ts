export function nextPowerOfTwo(value: number): number {
  let size = 1;
  while (size < value) {
    size *= 2;
  }
  return size;
}

export function hannWindow(size: number): Float32Array {
  const window = new Float32Array(size);
  for (let index = 0; index < size; index += 1) {
    window[index] = 0.5 * (1 - Math.cos((2 * Math.PI * index) / (size - 1)));
  }
  return window;
}

export function fftRadix2(real: Float32Array, imag: Float32Array): void {
  const size = real.length;
  let j = 0;
  for (let i = 1; i < size; i += 1) {
    let bit = size >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const realTmp = real[i] ?? 0;
      real[i] = real[j] ?? 0;
      real[j] = realTmp;
      const imagTmp = imag[i] ?? 0;
      imag[i] = imag[j] ?? 0;
      imag[j] = imagTmp;
    }
  }

  for (let length = 2; length <= size; length <<= 1) {
    const half = length >> 1;
    const angle = (-2 * Math.PI) / length;
    const wLenReal = Math.cos(angle);
    const wLenImag = Math.sin(angle);
    for (let start = 0; start < size; start += length) {
      let wReal = 1;
      let wImag = 0;
      for (let offset = 0; offset < half; offset += 1) {
        const even = start + offset;
        const odd = even + half;
        const oddReal = real[odd] ?? 0;
        const oddImag = imag[odd] ?? 0;
        const tReal = wReal * oddReal - wImag * oddImag;
        const tImag = wReal * oddImag + wImag * oddReal;
        real[odd] = (real[even] ?? 0) - tReal;
        imag[odd] = (imag[even] ?? 0) - tImag;
        real[even] = (real[even] ?? 0) + tReal;
        imag[even] = (imag[even] ?? 0) + tImag;
        const nextReal = wReal * wLenReal - wImag * wLenImag;
        wImag = wReal * wLenImag + wImag * wLenReal;
        wReal = nextReal;
      }
    }
  }
}

export function magnitudeSpectrum(frame: Float32Array): Float32Array {
  const size = nextPowerOfTwo(frame.length);
  const real = new Float32Array(size);
  const imag = new Float32Array(size);
  real.set(frame);
  fftRadix2(real, imag);
  const bins = size / 2;
  const magnitudes = new Float32Array(bins);
  for (let index = 0; index < bins; index += 1) {
    const re = real[index] ?? 0;
    const im = imag[index] ?? 0;
    magnitudes[index] = Math.hypot(re, im);
  }
  return magnitudes;
}
