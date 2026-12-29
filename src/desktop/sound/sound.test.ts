import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { defaultPreferences } from "../../services/settings/preferences.ts";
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
