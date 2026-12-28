import { zipSync } from "fflate";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { extractZip } from "../forensics/archives.ts";
import { toHex } from "./bytes.ts";
import { canonicalAnswer, combineAnswers, normalizePassword } from "./canonical.ts";
import { derivedItemId, sha256 } from "./hash.ts";
import { deriveBits } from "./kdf.ts";
import { createLock, openLock, readLock } from "./locks.ts";

const bytes = (text: string) => new TextEncoder().encode(text);
const random = (length: number) => crypto.getRandomValues(new Uint8Array(length));
const lock = (password: string, normalization: "relaxed" | "exact", content = "segredo") =>
  createLock(
    { name: "aberto.txt", bytes: bytes(content) },
    { lockId: "lock-1", password, normalization, iterations: 2, random },
  );

describe("published vectors", () => {
  it("SHA-256 (FIPS 180-4)", async () => {
    expect(await sha256(bytes("abc"))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("PBKDF2-SHA-256 (RFC 7914, first 32 bytes)", async () => {
    expect(toHex(await deriveBits("passwd", bytes("salt"), 1))).toBe(
      "55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc",
    );
    expect(toHex(await deriveBits("Password", bytes("NaCl"), 80000))).toBe(
      "4ddcd8f60b98be21830cee5ef22701f9641a4418d04c0414aeff08876b34ab56",
    );
  });
});

describe("normalizePassword", () => {
  it.each([
    ["  Águia   7 ", "relaxed", "aguia 7"],
    ["AGUIA 7", "relaxed", "aguia 7"],
    ["a\u0301guia\u00a07", "relaxed", "aguia 7"],
    [" Águia  7 ", "exact", "Águia  7"],
    ["A\u0301", "exact", "\u00c1"],
  ] as const)("%j in %s mode", (text, mode, expected) => {
    expect(normalizePassword(text, mode)).toBe(expected);
  });

  it("does not change what is already normalized", async () => {
    await fc.assert(
      fc.property(
        fc.string({ unit: "binary" }),
        fc.constantFrom("relaxed" as const, "exact" as const),
        (text, mode) => {
          const once = normalizePassword(text, mode);
          expect(normalizePassword(once, mode)).toBe(once);
        },
      ),
      { numRuns: 2000 },
    );
  });
});

describe("canonicalAnswer", () => {
  const separator = "\u001f";

  it.each([
    [{ type: "single" }, "o-1", "o-1"],
    [{ type: "multiple" }, ["b", "a", "b"], `a${separator}b`],
    [{ type: "code" }, " AB-123/4.5 ", "ab12345"],
    [{ type: "date", precision: "minute" }, "2026-03-01T10:59", "2026-03-01T10:59"],
    [{ type: "date", precision: "minute" }, "2026-03-01T10:59:59", "2026-03-01T10:59"],
    [{ type: "date", precision: "hour" }, "2026-03-01T10:59", "2026-03-01T10"],
    [{ type: "date", precision: "day" }, "2026-03-01T23:59", "2026-03-01"],
    [{ type: "date", precision: "hour" }, "2026-03-01", null],
    [{ type: "date", precision: "day" }, "ontem", null],
    [{ type: "single" }, "", null],
    [{ type: "multiple" }, [], null],
    [{ type: "code" }, " - ", null],
    [{ type: "code" }, undefined, null],
  ] as const)("%j with %j", (question, answer, expected) => {
    const value = typeof answer === "object" ? [...answer] : answer;
    expect(canonicalAnswer(question, value)).toBe(expected);
  });

  it("combines only complete answers", () => {
    expect(combineAnswers(["a", "b"])).toBe("a\u001eb");
    expect(combineAnswers(["a", null])).toBeNull();
  });
});

describe("derivedItemId", () => {
  it("is stable and depends on every part", async () => {
    const id = await derivedItemId("f-0142", "extract", "a/b.txt");
    expect(id).toMatch(/^d-[0-9a-f]{16}$/);
    expect(await derivedItemId("f-0142", "extract", "a/b.txt")).toBe(id);
    const others = await Promise.all([
      derivedItemId("f-0143", "extract", "a/b.txt"),
      derivedItemId("f-0142", "decrypt", "a/b.txt"),
      derivedItemId("f-0142", "extract", "a/c.txt"),
    ]);
    expect(new Set([id, ...others]).size).toBe(4);
    const expected = await sha256(bytes("f-0142\u001fextract\u001fa/b.txt"));
    expect(id).toBe(`d-${expected.slice(0, 16)}`);
  });
});

describe("protected files", () => {
  it("open with the password, forgiving case and accents only when relaxed", async () => {
    const relaxed = await lock("Águia 7", "relaxed");
    expect(await openLock(relaxed, " aguia  7")).toEqual({
      name: "aberto.txt",
      bytes: bytes("segredo"),
    });
    const exact = await lock("Águia 7", "exact");
    expect(await openLock(exact, "Águia 7 ")).not.toBeNull();
    expect(await openLock(exact, "águia 7")).toBeNull();
  });

  it("follow the documented layout and hide the original name", async () => {
    const file = await lock("x", "relaxed");
    expect(new TextDecoder().decode(file.subarray(0, 8))).toBe("MOSLOCK1");
    const length = new DataView(file.buffer).getUint32(8);
    const header = JSON.parse(new TextDecoder().decode(file.subarray(12, 12 + length))) as unknown;
    expect(header).toEqual(readLock(file)?.header);
    expect(header).toMatchObject({ lockId: "lock-1", normalization: "relaxed", iterations: 2 });
    expect(new TextDecoder("latin1").decode(file)).not.toContain("aberto");
  });

  it("round-trip any password and content, and refuse any other password", async () => {
    await fc.assert(
      fc.property(fc.string(), fc.string(), fc.uint8Array(), async (password, other, data) => {
        const file = await createLock(
          { name: "x", bytes: data },
          { lockId: "l", password, normalization: "exact", iterations: 1, random },
        );
        expect((await openLock(file, password))?.bytes).toEqual(new Uint8Array(data));
        fc.pre(other.normalize("NFC").trim() !== password.normalize("NFC").trim());
        expect(await openLock(file, other)).toBeNull();
      }),
    );
  });

  it("never throw on damaged or unrelated bytes", async () => {
    const file = await lock("x", "relaxed");
    await fc.assert(
      fc.property(fc.nat(file.length), fc.nat(255), async (at, byte) => {
        expect(await openLock(file.slice(0, at), "x").then((value) => value === null)).toBe(
          at < file.length,
        );
        const damaged = file.slice();
        damaged[at % file.length] = byte;
        await openLock(damaged.fill(byte, at, at + 1), "x");
      }),
    );
    expect(readLock(bytes("MOSLOCK1"))).toBeNull();
    expect(readLock(bytes("texto comum qualquer"))).toBeNull();
  }, 60_000);
});

describe("extractZip", () => {
  it("reads files whatever the name, skipping folders", () => {
    const zip = zipSync({ "a.txt": bytes("1"), pasta: { "b.txt": bytes("2") } });
    expect(extractZip(zip)).toEqual({
      ok: true,
      value: [
        { path: "a.txt", bytes: bytes("1") },
        { path: "pasta/b.txt", bytes: bytes("2") },
      ],
    });
  });

  it.each([
    ["other data", bytes("texto"), "NOT_AN_ARCHIVE"],
    ["a cut archive", zipSync({ "a.txt": bytes("1") }).slice(0, 40), "DAMAGED"],
    ["a path that escapes", zipSync({ "../a.txt": bytes("1") }), "DAMAGED"],
    ["an absolute path", zipSync({ "/a.txt": bytes("1") }), "DAMAGED"],
  ])("refuses %s", (_name, data, error) => {
    expect(extractZip(data)).toEqual({ ok: false, error });
  });
});

