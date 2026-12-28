import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { decrypt, encrypt } from "./aes.ts";
import { fromBase64, toBase64, toHex } from "./bytes.ts";

const fromHex = (hex: string) =>
  Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));

describe("bytes", () => {
  it("round-trips Base64, including large data", async () => {
    await fc.assert(
      fc.property(fc.uint8Array(), (bytes) => {
        expect(fromBase64(toBase64(bytes))).toEqual(new Uint8Array(bytes));
      }),
    );
    const large = new Uint8Array(300_000).fill(200);
    expect(fromBase64(toBase64(large))).toEqual(large);
    expect(toBase64(new TextEncoder().encode("ação"))).toBe("YcOnw6Nv");
    expect(toHex(Uint8Array.of(0, 15, 255))).toBe("000fff");
  });
});

describe("AES-256-GCM", () => {
  // Test case 14 of the original GCM specification (McGrew and Viega).
  it("matches a published vector", async () => {
    const zeros = new Uint8Array(32);
    const sealed = await encrypt(new Uint8Array(16), zeros, new Uint8Array(12));
    expect(toHex(sealed)).toBe("cea7403d4d606b6e074ec5d3baf39d18d0d1c8a799996bf0265b98b5d48ab919");
    expect(await decrypt(fromHex(toHex(sealed)), zeros, new Uint8Array(12))).toEqual(
      new Uint8Array(16),
    );
  });

  it("round-trips, and refuses another key or any changed byte", async () => {
    const bytes = (length: number) => fc.uint8Array({ minLength: length, maxLength: length });
    await fc.assert(
      fc.property(fc.uint8Array(), bytes(32), bytes(12), fc.nat(), async (data, key, iv, at) => {
        const sealed = await encrypt(data, key, iv);
        expect(await decrypt(sealed, key, iv)).toEqual(new Uint8Array(data));
        const index = at % sealed.length;
        const damaged = sealed.slice();
        damaged[index] = (damaged[index] ?? 0) ^ 1;
        expect(await decrypt(damaged, key, iv)).toBeNull();
        const otherKey = key.slice();
        otherKey[0] = (otherKey[0] ?? 0) ^ 1;
        expect(await decrypt(sealed, otherKey, iv)).toBeNull();
      }),
    );
  });
});
