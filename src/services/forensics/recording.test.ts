import { strToU8, zipSync } from "fflate";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { correctTime, readRecording, secondsBetween, showTime } from "./recording.ts";

const pack = (index: unknown, files: Record<string, Uint8Array> = {}) =>
  zipSync({ "gravacao.json": strToU8(JSON.stringify(index)), ...files });

describe("readRecording", () => {
  const frames = [
    { file: "1.png", at: "2026-03-01 22:14:03" },
    { file: "2.png", at: "2026-03-01 22:14:08" },
  ];

  it("reads the frames in the order of the index", () => {
    const bytes = pack({ camera: "Portão", frames }, { "2.png": strToU8("b"), "1.png": strToU8("a") });
    expect(readRecording(bytes)).toMatchObject({
      camera: "Portão",
      frames: [{ file: "1.png", bytes: strToU8("a") }, { file: "2.png" }],
    });
  });

  it("leaves out frames that are not there, and refuses the rest", () => {
    expect(readRecording(pack({ camera: "A", frames }, { "2.png": strToU8("b") }))?.frames).toHaveLength(1);
    expect(readRecording(pack({ camera: "A", frames }))).toBeNull();
    expect(readRecording(pack({ camera: "A", frames: [{ file: "1.png", at: "ontem" }] }))).toBeNull();
    expect(readRecording(zipSync({ "a.txt": strToU8("a") }))).toBeNull();
  });

  it("never throws", async () => {
    await fc.assert(
      fc.property(fc.uint8Array(), (bytes) => {
        expect(readRecording(bytes)).toBeNull();
      }),
    );
  });
});

it("corrects the clock across days and back", async () => {
  expect(correctTime("2026-03-01 23:59:30", 60)).toBe("2026-03-02 00:00:30");
  await fc.assert(
    fc.property(fc.integer({ min: -100_000, max: 100_000 }), (seconds) => {
      const at = "2026-03-01 12:00:00";
      expect(correctTime(correctTime(at, seconds), -seconds)).toBe(at);
      expect(secondsBetween(at, correctTime(at, seconds))).toBe(seconds);
    }),
  );
  expect(showTime("2026-03-01 23:59:30")).toBe("01/03/2026 23:59:30");
});
