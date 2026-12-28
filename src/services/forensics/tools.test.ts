import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createLock } from "../crypto/locks.ts";
import { codecs, decodeSteps, encodeSteps, type CodecStep } from "./codecs.ts";
import { formatRow, indexOfBytes, parseHex, parseOffset } from "./hex.ts";
import { identify } from "./signatures.ts";
import { findStrings } from "./strings.ts";

const bytes = (text: string) => new TextEncoder().encode(text);
const latin1 = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

function decode(text: string, ...steps: CodecStep[]): string {
  const result = decodeSteps(bytes(text), steps);
  return result.ok ? new TextDecoder().decode(result.value) : result.error.code;
}

describe("codecs", () => {
  it.each<[string, string, CodecStep]>([
    // RFC 4648, section 10.
    ["Zg==", "f", { codec: "base64" }],
    ["Zm9vYmE=", "fooba", { codec: "base64" }],
    ["Zm9v\nYmFy", "foobar", { codec: "base64" }],
    ["Zm9vYg", "foob", { codec: "base64" }],
    ["66 6f 6F", "foo", { codec: "hex" }],
    ["0x666f6f", "foo", { codec: "hex" }],
    ["Khoor, Zruog!", "Hello, World!", { codec: "caesar", key: "3" }],
    ["Uryyb", "Hello", { codec: "caesar", key: "13" }],
    // The classic example of the cipher.
    ["LXFOPVEFRNHR", "ATTACKATDAWN", { codec: "vigenere", key: "lemon" }],
    ["Lx fopv ef rnhr", "At tack at dawn", { codec: "vigenere", key: "LEMON" }],
  ])("%s becomes %s", (input, output, step) => {
    expect(decode(input, step)).toBe(output);
  });

  it("applies XOR with a text or with bytes", () => {
    const secret = encodeSteps(bytes("Olá"), [{ codec: "xor", key: "0x2a" }]);
    expect([...secret]).toEqual([...bytes("Olá")].map((byte) => byte ^ 0x2a));
    const same = decodeSteps(secret, [{ codec: "xor", key: "*" }]);
    expect(same).toEqual({ ok: true, value: bytes("Olá") });
  });

  it.each<[string, CodecStep, string]>([
    ["a", { codec: "base64" }, "BAD_INPUT"],
    ["açã", { codec: "base64" }, "BAD_INPUT"],
    ["abc", { codec: "hex" }, "BAD_INPUT"],
    ["a", { codec: "xor", key: "" }, "BAD_KEY"],
    ["a", { codec: "xor", key: "0x1" }, "BAD_KEY"],
    ["a", { codec: "caesar", key: "três" }, "BAD_KEY"],
    ["a", { codec: "vigenere", key: "a1" }, "BAD_KEY"],
  ])("explains why %s cannot be decoded with %j", (input, step, code) => {
    expect(decode(input, step)).toBe(code);
  });

  it("names the step that failed", () => {
    expect(decodeSteps(bytes("Zm9v"), [{ codec: "base64" }, { codec: "hex" }])).toEqual({
      ok: false,
      error: { code: "BAD_INPUT", step: 1 },
    });
  });

  it("returns what was encoded, with any chain of steps", async () => {
    const step = fc.oneof(
      fc.constantFrom<CodecStep>({ codec: "base64" }, { codec: "hex" }),
      fc.integer({ min: -60, max: 60 }).map((key): CodecStep => ({ codec: "caesar", key: String(key) })),
      fc.stringMatching(/^[A-Za-z]{1,8}$/).map((key): CodecStep => ({ codec: "vigenere", key })),
    );
    // XOR may leave bytes that are not text, so it comes where nothing needs text after it.
    const last = fc.option(
      fc.string({ minLength: 1, unit: "grapheme" }).filter((key) => !/^0x/i.test(key)),
      { nil: undefined },
    );
    await fc.assert(
      fc.property(fc.string({ unit: "grapheme" }), fc.array(step, { maxLength: 4 }), last, (text, steps, key) => {
        const chain: CodecStep[] = key === undefined ? steps : [{ codec: "xor", key }, ...steps];
        expect(decodeSteps(encodeSteps(bytes(text), chain), chain)).toEqual({
          ok: true,
          value: bytes(text),
        });
      }),
    );
    expect(codecs).toHaveLength(5);
  });
});

describe("signatures", () => {
  it.each([
    ["\xff\xd8\xff\xe0", "jpeg"],
    ["\x89PNG\r\n\x1a\n", "png"],
    ["GIF89a", "gif"],
    ["RIFF\0\0\0\0WEBP", "webp"],
    ["RIFF\0\0\0\0WAVE", "wav"],
    ["%PDF-1.7", "pdf"],
    ["PK\x03\x04", "zip"],
    ["SQLite format 3\0", "sqlite"],
    ["\0\0\0\x18ftypmp42", "mp4"],
  ])("knows %j", (start, format) => {
    expect(identify(latin1(start))?.format).toBe(format);
  });

  it("knows a protected file, and does not guess about text", async () => {
    const lock = await createLock(
      { name: "a.txt", bytes: bytes("a") },
      { lockId: "lock-1", password: "x", normalization: "relaxed", iterations: 1, random: (n) => new Uint8Array(n) },
    );
    expect(identify(lock)?.format).toBe("protected");
    for (const text of ["", "BM é uma sigla", "MZ", "Olá"]) expect(identify(bytes(text))).toBeNull();
  });
});

describe("strings", () => {
  it("finds readable text and where it is", () => {
    const data = new Uint8Array([0, 1, ...bytes("senha: João"), 0, ...bytes("abc"), 255, ...bytes("fim.")]);
    expect(findStrings(data)).toEqual([
      { offset: 2, text: "senha: João" },
      { offset: 19, text: "fim." },
    ]);
    expect(findStrings(data, 3).map(({ text }) => text)).toContain("abc");
  });
});

describe("hex", () => {
  it("formats rows like xxd", () => {
    expect(formatRow(bytes("Mystery OS, teste\n"), 0)).toBe(
      "00000000: 4d79 7374 6572 7920 4f53 2c20 7465 7374  Mystery OS, test",
    );
    expect(formatRow(bytes("Mystery OS, teste\n"), 16)).toBe(
      "00000010: 650a                                     e.",
    );
  });

  it("reads bytes and positions", () => {
    expect(parseHex("0xFF d8-ff:e0")).toEqual(new Uint8Array([255, 216, 255, 224]));
    expect(parseHex("f")).toBeNull();
    expect(["16", "0x10", "10h", "-1", "xyz", ""].map(parseOffset)).toEqual([16, 16, 16, null, null, null]);
  });

  it("finds the first match, like a slow search does", async () => {
    const small = fc.uint8Array({ max: 2, maxLength: 40 });
    await fc.assert(
      fc.property(small, fc.uint8Array({ max: 2, minLength: 1, maxLength: 4 }), fc.nat(45), (data, wanted, from) => {
        const slow = Array.from(data).findIndex(
          (_, at) =>
            at >= from &&
            at + wanted.length <= data.length &&
            wanted.every((byte, index) => data[at + index] === byte),
        );
        expect(indexOfBytes(data, wanted, from)).toBe(slow);
      }),
    );
  });
});
