/** One column for each moment, one row for each frequency from the lowest, from 0 to 1. */
export type Spectrogram = { columns: number; rows: number; values: Float32Array };

const FLOOR_DB = -90;

/** In place. The length must be a power of two. */
function transform(real: Float32Array, imaginary: Float32Array): void {
  const size = real.length;
  for (let index = 1, other = 0; index < size; index += 1) {
    let bit = size >> 1;
    for (; other & bit; bit >>= 1) other ^= bit;
    other ^= bit;
    if (index < other) {
      [real[index], real[other]] = [real[other] ?? 0, real[index] ?? 0];
      [imaginary[index], imaginary[other]] = [imaginary[other] ?? 0, imaginary[index] ?? 0];
    }
  }
  for (let length = 2; length <= size; length *= 2) {
    const half = length / 2;
    const angle = (-2 * Math.PI) / length;
    for (let step = 0; step < half; step += 1) {
      const cos = Math.cos(angle * step);
      const sin = Math.sin(angle * step);
      for (let start = step; start < size; start += length) {
        const end = start + half;
        const r = (real[end] ?? 0) * cos - (imaginary[end] ?? 0) * sin;
        const i = (real[end] ?? 0) * sin + (imaginary[end] ?? 0) * cos;
        const [baseR, baseI] = [real[start] ?? 0, imaginary[start] ?? 0];
        real[end] = baseR - r;
        imaginary[end] = baseI - i;
        real[start] = baseR + r;
        imaginary[start] = baseI + i;
      }
    }
  }
}

/** Short-time Fourier transform with a Hann window. The strongest sound is 1. */
export function spectrogram(samples: Float32Array, columns: number, size = 1024): Spectrogram {
  const rows = size / 2;
  const values = new Float32Array(columns * rows);
  const window = Float32Array.from(
    { length: size },
    (_, index) => 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / size),
  );
  const real = new Float32Array(size);
  const imaginary = new Float32Array(size);
  let strongest = 0;
  for (let column = 0; column < columns; column += 1) {
    const middle = ((column + 0.5) / columns) * samples.length;
    const start = Math.round(middle - size / 2);
    for (let index = 0; index < size; index += 1) {
      real[index] = (samples[start + index] ?? 0) * (window[index] ?? 0);
    }
    imaginary.fill(0);
    transform(real, imaginary);
    for (let row = 0; row < rows; row += 1) {
      const power = Math.hypot(real[row] ?? 0, imaginary[row] ?? 0);
      values[column * rows + row] = power;
      strongest = Math.max(strongest, power);
    }
  }
  for (let index = 0; index < values.length; index += 1) {
    const ratio = (values[index] ?? 0) / (strongest || 1);
    const db = ratio > 0 ? 20 * Math.log10(ratio) : FLOOR_DB;
    values[index] = Math.max(0, 1 - db / FLOOR_DB);
  }
  return { columns, rows, values };
}

/** The highest point of each part, for drawing the wave. */
export function peaks(samples: Float32Array, count: number): number[] {
  return Array.from({ length: count }, (_, index) => {
    const from = Math.floor((index * samples.length) / count);
    const to = Math.floor(((index + 1) * samples.length) / count);
    let highest = 0;
    for (let at = from; at < to; at += 1) highest = Math.max(highest, Math.abs(samples[at] ?? 0));
    return highest;
  });
}

/** One channel, 16 bits. */
export function toWav(samples: Float32Array, rate: number): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const write = (offset: number, text: string) => {
    bytes.set(new TextEncoder().encode(text), offset);
  };
  write(0, "RIFF");
  view.setUint32(4, bytes.length - 8, true);
  write(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, index) => {
    view.setInt16(44 + index * 2, Math.max(-1, Math.min(1, sample)) * 32767, true);
  });
  return bytes;
}
