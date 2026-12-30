import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { defaultPreferences } from "../../services/settings/preferences.ts";
import { effects, type Effect } from "./effects.ts";
import { soundOfChange } from "./interface-sounds.ts";
import { levelOf } from "./levels.ts";
import { loopingNoise } from "./noise.ts";
import { frequencyOf, lengthOf, pieces } from "./score.ts";

describe("levels", () => {
  it("keeps the three volumes apart, and silences all of them when muted", () => {
    const own = { ...defaultPreferences, ambienceVolume: 0, effectsVolume: 50, musicVolume: 100 };
    expect(levelOf(own, "ambience")).toBe(0);
    expect(levelOf(own, "effects")).toBe(0.25);
    expect(levelOf(own, "music")).toBe(1);
    expect(levelOf({ ...own, isMuted: true }, "music")).toBe(0);
  });
});

describe("effects", () => {
  it("are short, and never loud enough to hurt when a few play together", () => {
    for (const { notes = [], bursts = [] } of Object.values<Effect>(effects)) {
      const parts = [...notes, ...bursts];
      expect(parts.length).toBeGreaterThan(0);
      for (const { frequency, to = frequency, after, seconds, volume } of parts) {
        expect(Math.min(frequency, to)).toBeGreaterThan(40);
        expect(after + seconds).toBeLessThan(1.5);
        expect(volume).toBeLessThanOrEqual(0.45);
      }
    }
  });

  it("follow the windows that appear and go away, and not the ones that only move", () => {
    const shown = { isMinimized: false };
    const away = { isMinimized: true };
    expect(soundOfChange({}, { a: shown })).toBe("open");
    expect(soundOfChange({ a: away }, { a: shown })).toBe("open");
    expect(soundOfChange({ a: shown }, { a: away })).toBe("close");
    expect(soundOfChange({ a: shown }, {})).toBe("close");
    expect(soundOfChange({ a: shown }, { a: { ...shown } })).toBeNull();
    expect(soundOfChange({ a: away }, {})).toBeNull();
    // Another case brings its own windows.
    expect(soundOfChange({ a: shown }, { b: shown })).toBe("open");
  });
});

describe("noise", () => {
  it("never passes the limit, and repeats without a click", () => {
    void fc.assert(
      fc.property(fc.integer({ min: 9000, max: 20000 }), (length) => {
        const loop = loopingNoise(length, 0.985);
        expect(loop).toHaveLength(length);
        expect(loop.every((sample) => Math.abs(sample) <= 1)).toBe(true);
        const jumps = loop.map((sample, index) => Math.abs(sample - (loop.at(index - 1) ?? 0)));
        // The first jump is from the last sample to the first one.
        expect(jumps[0]).toBeLessThanOrEqual(Math.max(...jumps.slice(1)) * 1.5);
      }),
      { numRuns: 20 },
    );
  });
});

describe("music", () => {
  it("knows the notes", () => {
    expect(frequencyOf("A4")).toBe(440);
    expect(frequencyOf("C4")).toBeCloseTo(261.63, 1);
    expect(frequencyOf("Bb3")).toBeCloseTo(233.08, 1);
    expect(() => frequencyOf("H4")).toThrow("Not a note");
  });

  it("has only notes that can be heard, in pieces that end", () => {
    for (const notes of Object.values(pieces)) {
      for (const { pitch } of notes) expect(frequencyOf(pitch)).toBeGreaterThan(40);
      expect(lengthOf(notes)).toBeLessThan(35);
    }
  });
});
