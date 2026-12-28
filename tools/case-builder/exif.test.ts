import { afterEach, describe, expect, it } from "vitest";
import { photo } from "../../fixtures/smoke-case/photo.ts";
import { fromBase64 } from "../../src/services/crypto/bytes.ts";
import { readMetadata } from "../../src/services/forensics/metadata.ts";
import { withMetadata } from "./exif.ts";

const original = process.env.TZ;
afterEach(() => {
  process.env.TZ = original;
});

const jpeg = fromBase64(photo);
const tagged = withMetadata(jpeg, {
  make: "Marca",
  model: "Modelo 1",
  takenAt: "2026:02:27 22:41:09",
  gps: { latitude: -3.1, longitude: -60.025 },
});

const valueOf = async (bytes: Uint8Array, wanted: string) =>
  (await readMetadata(bytes)).find(({ name }) => name === wanted)?.value;

describe("readMetadata", () => {
  it.each(["Asia/Tokyo", "America/Manaus"])("shows dates as written in %s", async (zone) => {
    process.env.TZ = zone;
    expect(await valueOf(tagged, "DateTimeOriginal")).toBe("2026:02:27 22:41:09");
  });

  it("reads the camera and the position", async () => {
    expect(await valueOf(tagged, "Model")).toBe("Modelo 1");
    expect(Number(await valueOf(tagged, "latitude"))).toBeCloseTo(-3.1, 4);
    expect(Number(await valueOf(tagged, "longitude"))).toBeCloseTo(-60.025, 4);
  });

  it("finds nothing in files without metadata, and never throws", async () => {
    expect(await readMetadata(jpeg)).toEqual([]);
    expect(await readMetadata(new Uint8Array())).toEqual([]);
    expect(await readMetadata(new TextEncoder().encode("texto comum"))).toEqual([]);
    for (let length = 0; length < tagged.length; length += 7) {
      await readMetadata(tagged.slice(0, length));
    }
  });
});
