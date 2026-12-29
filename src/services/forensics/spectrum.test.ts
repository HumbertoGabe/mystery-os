import { describe, expect, it } from "vitest";
import { paintSound, tones } from "../../../tools/case-builder/sound.ts";
import { peaks, spectrogram, toWav } from "./spectrum.ts";

const RATE = 8000;
const sine = (frequency: number, seconds = 1) =>
  Float32Array.from({ length: RATE * seconds }, (_, index) =>
    Math.sin((2 * Math.PI * frequency * index) / RATE),
  );

describe("spectrogram", () => {
  it("is brightest where the sound is", () => {
    const { columns, rows, values } = spectrogram(sine(1000), 10, 512);
    expect([columns, rows]).toEqual([10, 256]);
    const middle = [...values.subarray(5 * rows, 6 * rows)];
    // Each row is 8000 / 512 Hz.
    expect(middle.indexOf(Math.max(...middle))).toBe(64);
    expect(middle[64]).toBeCloseTo(1, 2);
    expect(middle[200]).toBeLessThan(0.4);
  });

  it("is empty for silence, and accepts a sound shorter than its window", () => {
    expect(Math.max(...spectrogram(new Float32Array(100), 4, 256).values)).toBe(0);
    expect(spectrogram(new Float32Array(0), 4, 256).values).toHaveLength(512);
  });

  it("shows what was painted", () => {
    const sound = paintSound(["#..", "..#"], { rate: RATE, seconds: 3, lowest: 1000, highest: 3000 });
    const { rows, values } = spectrogram(sound, 3, 512);
    const at = (column: number, frequency: number) =>
      values[column * rows + Math.round((frequency * 512) / RATE)] ?? 0;
    expect(at(0, 3000)).toBeGreaterThan(0.8);
    expect(at(0, 1000)).toBeLessThan(0.5);
    expect(at(1, 3000)).toBeLessThan(0.5);
    expect(at(2, 1000)).toBeGreaterThan(0.8);
  });

  it("shows the two tones of a phone key", () => {
    const { rows, values } = spectrogram(tones("5", RATE), 1, 1024);
    const strongest = [...values.subarray(0, rows)]
      .map((value, row) => ({ value, hertz: (row * RATE) / 1024 }))
      .filter(({ value }) => value > 0.95)
      .map(({ hertz }) => (Math.abs(hertz - 770) < 16 ? 770 : Math.abs(hertz - 1336) < 16 ? 1336 : hertz));
    expect(new Set(strongest)).toEqual(new Set([770, 1336]));
  });
});

it("finds the peaks", () => {
  expect(peaks(Float32Array.from([0, -0.5, 0.25, 1]), 2)).toEqual([0.5, 1]);
  expect(peaks(new Float32Array(0), 2)).toEqual([0, 0]);
});

it("writes a WAV", () => {
  const bytes = toWav(Float32Array.from([0, 1, -1, 2]), RATE);
  const view = new DataView(bytes.buffer);
  expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe("RIFF");
  expect(bytes).toHaveLength(52);
  expect([44, 46, 48, 50].map((at) => view.getInt16(at, true))).toEqual([0, 32767, -32767, 32767]);
});
