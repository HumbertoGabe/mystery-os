import { toWav } from "../../src/services/forensics/spectrum.ts";

/** Joins sounds that play at the same time. The result never clips. */
export function mix(...sounds: Float32Array[]): Float32Array {
  const result = new Float32Array(Math.max(0, ...sounds.map(({ length }) => length)));
  for (const sound of sounds) {
    sound.forEach((sample, index) => {
      result[index] = (result[index] ?? 0) + sample;
    });
  }
  const loudest = result.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
  return loudest > 0.95 ? result.map((sample) => (sample * 0.95) / loudest) : result;
}

type Paint = { rate: number; seconds: number; lowest: number; highest: number };

/** Rows of a picture, from the top, where "#" is a sound. It can be read in the spectrogram. */
export function paintSound(rows: string[], { rate, seconds, lowest, highest }: Paint) {
  const columns = Math.max(...rows.map(({ length }) => length));
  const length = Math.round(rate * seconds);
  const layers = rows.map((row, index) => {
    const share = rows.length === 1 ? 0 : index / (rows.length - 1);
    const frequency = highest - share * (highest - lowest);
    return Float32Array.from({ length }, (_, at) =>
      row[Math.floor((at / length) * columns)] === "#"
        ? 0.1 * Math.sin((2 * Math.PI * frequency * at) / rate)
        : 0,
    );
  });
  return mix(...layers);
}

const lows = [697, 770, 852, 941];
const highs = [1209, 1336, 1477];
const keys = "123456789*0#";

/** The sound of the keys of a phone, each with 0.2 seconds and as much silence after it. */
export function tones(digits: string, rate: number): Float32Array {
  const part = Math.round(rate * 0.2);
  const result = new Float32Array(digits.length * part * 2);
  Array.from(digits).forEach((digit, index) => {
    const key = keys.indexOf(digit);
    if (key < 0) throw new Error("Only the keys of a phone have tones");
    for (const hertz of [lows[Math.floor(key / 3)] ?? 0, highs[key % 3] ?? 0]) {
      for (let at = 0; at < part; at += 1) {
        const place = index * part * 2 + at;
        result[place] = (result[place] ?? 0) + 0.3 * Math.sin((2 * Math.PI * hertz * at) / rate);
      }
    }
  });
  return result;
}

export { toWav };
