import * as fc from "fast-check";
import { expect, it } from "vitest";
import { packAuthorFiles, unpackAuthorFiles } from "./archive.ts";

const bytes = (text: string) => new TextEncoder().encode(text);

it("returns the same files", async () => {
  const path = fc.stringMatching(/^[a-z]{1,8}(\/[a-z]{1,8})?\.[a-z]{1,3}$/);
  await fc.assert(
    fc.property(fc.dictionary(path, fc.uint8Array(), { noNullPrototype: true }), async (files) => {
      const names = Object.keys(files);
      fc.pre(!names.some((name) => names.some((other) => other.startsWith(`${name}/`))));
      expect(await unpackAuthorFiles(await packAuthorFiles(files))).toEqual(files);
    }),
  );
});

it("does not show names or content when opened as text", async () => {
  const packed = await packAuthorFiles({ "culpado.md": bytes("segredo ".repeat(20)) });
  expect(new TextDecoder("latin1").decode(packed)).not.toMatch(/culpado|segredo/);
});

it("refuses paths that leave the folder, and other files", async () => {
  for (const path of ["../fora.txt", "a/../../b", "/raiz", "C:/x", "a\\b"]) {
    const packed = await packAuthorFiles({ [path]: bytes("x") });
    await expect(unpackAuthorFiles(packed)).rejects.toThrow("Unsafe path");
  }
  await expect(unpackAuthorFiles(bytes("texto"))).rejects.toThrow();
});
