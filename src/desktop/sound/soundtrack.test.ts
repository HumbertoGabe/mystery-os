import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { barSeconds, composeBar, layersAt, SECTION_BARS, type Mood } from "./soundtrack.ts";

/** A repeatable stand-in for chance. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807 + 11) % 2147483647;
    return state / 2147483647;
  };
}

const moods: Mood[] = ["night", "morning"];
const scales: Record<Mood, number[]> = {
  // D minor with the raised seventh of its dominant, and F major.
  night: [0, 1, 2, 4, 5, 7, 9, 10],
  morning: [0, 2, 4, 5, 7, 9, 10],
};

describe("soundtrack", () => {
  it("always stays in key, audible and soft", () => {
    void fc.assert(
      fc.property(
        fc.constantFrom(...moods),
        fc.nat(5000),
        fc.integer({ min: 1, max: 1e6 }),
        (mood, bar, seed) => {
          for (const { pitch, at, seconds, volume, voice } of composeBar(mood, bar, seeded(seed))) {
            if (voice !== "brush") {
              expect(scales[mood]).toContain(pitch % 12);
              expect(pitch).toBeGreaterThanOrEqual(28);
              expect(pitch).toBeLessThanOrEqual(88);
            }
            expect(at).toBeGreaterThanOrEqual(0);
            expect(at).toBeLessThan(barSeconds(mood));
            expect(seconds).toBeGreaterThan(0);
            expect(volume).toBeGreaterThan(0);
            expect(volume).toBeLessThanOrEqual(0.2);
          }
        },
      ),
    );
  });

  it("does not repeat itself bar for bar, and rests now and then", () => {
    const random = seeded(7);
    const sections = Array.from({ length: 12 }, (_, section) =>
      JSON.stringify(
        Array.from({ length: SECTION_BARS }, (_, bar) =>
          composeBar("night", section * SECTION_BARS + bar, random),
        ),
      ),
    );
    const played = sections.filter((_, section) => layersAt(section * SECTION_BARS).length > 0);
    expect(new Set(played).size).toBe(played.length);
    expect(played.length).toBeLessThan(sections.length);
    expect(played.length).toBeGreaterThan(sections.length / 2);
  });

  it("never plays more than a small group at once", () => {
    for (const mood of moods) {
      for (let bar = 0; bar < 200; bar++) {
        expect(composeBar(mood, bar, seeded(bar + 1)).length).toBeLessThan(24);
      }
    }
  });
});
