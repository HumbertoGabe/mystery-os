import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { writePdf } from "../../../fixtures/smoke-case/pdf.ts";
import { readMetadata } from "./metadata.ts";
import { isPdf, readPdfText } from "./pdf.ts";

const bytesOf = (text: string) => new TextEncoder().encode(text);
const sample = bytesOf(
  writePdf(
    [
      [
        { text: "Documento de teste", y: 240 },
        { text: "Nome coberto: Pessoa Tres", y: 200, isCovered: true },
      ],
      [{ text: "Segunda pagina", y: 240 }],
    ],
    {
      Author: "Pessoa Um",
      CreationDate: "D:20260227224109-03'00'",
      ModDate: "D:20260301",
    },
  ),
);

describe("readPdfText", () => {
  it("gives every line of every page, and also what a drawing covers", async () => {
    expect(await readPdfText(sample)).toBe(
      "Documento de teste\nNome coberto: Pessoa Tres\n\nSegunda pagina",
    );
  });

  it("does not use up the bytes that it received", async () => {
    const before = sample.slice();
    await readPdfText(sample);
    expect(sample).toEqual(before);
  });

  it("gives null for what is not a PDF, or is a broken one", async () => {
    expect(isPdf(sample)).toBe(true);
    expect(isPdf(bytesOf("Texto"))).toBe(false);
    expect(await readPdfText(bytesOf("Texto"))).toBeNull();
    expect(await readPdfText(bytesOf("%PDF-1.7\nnada"))).toBeNull();
  });

  it("never throws, wherever the file was cut", async () => {
    await fc.assert(
      fc.property(fc.nat(sample.length), async (end) => {
        const text = await readPdfText(sample.subarray(0, end));
        expect(text === null || typeof text === "string").toBe(true);
      }),
      { numRuns: 40 },
    );
  });
});

describe("readMetadata of a PDF", () => {
  it("shows its author, its dates with their own time zone, and its pages", async () => {
    expect(await readMetadata(sample)).toEqual([
      { group: "pdf", name: "Author", value: "Pessoa Um" },
      { group: "pdf", name: "CreationDate", value: "2026-02-27 22:41:09 -03:00" },
      { group: "pdf", name: "ModDate", value: "2026-03-01" },
      { group: "pdf", name: "PDFFormatVersion", value: "1.4" },
      { group: "pdf", name: "PageCount", value: "2" },
    ]);
  });

  it("finds nothing in a broken one", async () => {
    expect(await readMetadata(bytesOf("%PDF-1.7\nnada"))).toEqual([]);
  });
});
