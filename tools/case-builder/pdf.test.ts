import { describe, expect, it } from "vitest";
import { readMetadata } from "../../src/services/forensics/metadata.ts";
import { readPdfText } from "../../src/services/forensics/pdf.ts";
import { findStrings } from "../../src/services/forensics/strings.ts";
import { renderPdf } from "./pdf.ts";

const info = {
  title: "Contrato (cópia) \\ 2",
  author: "Pessoa Um",
  creator: "Escritor 3",
  producer: "Escritor 3",
  createdAt: "2026-02-26T10:15:00-04:00",
};
const html = `<style>.barra { position: relative } .barra::after { content: ""; position: absolute; inset: 0; background: #000 }</style>
  <h1>Olá, recibo</h1><p>Valor: <span class="barra">R$ 90,00</span></p>
  <p style="break-before: page">Segunda página</p>`;

describe("renderPdf", { timeout: 30_000 }, () => {
  it("keeps the text, also under a bar, and only the metadata it was given", async () => {
    const pdf = await renderPdf({ html, info });
    const text = await readPdfText(pdf);
    expect(text).toContain("Olá, recibo");
    expect(text).toContain("R$ 90,00");
    expect(text).toContain("\n\nSegunda página");
    const fields = await readMetadata(pdf);
    expect(fields.map(({ name, value }) => [name, value])).toEqual([
      ["Title", info.title],
      ["Author", "Pessoa Um"],
      ["Creator", "Escritor 3"],
      ["Producer", "Escritor 3"],
      ["CreationDate", "2026-02-26 10:15:00 -04:00"],
      ["ModDate", "2026-02-26 10:15:00 -04:00"],
      ["PDFFormatVersion", "1.4"],
      ["PageCount", "2"],
    ]);
    // Neither the program that made it nor the day of the real computer.
    const strings = findStrings(pdf).map((found) => found.text).join("\n");
    expect(strings).not.toMatch(/Mozilla|Headless|Skia|Edg\//);
    expect(strings).not.toContain(`D:${String(new Date().getUTCFullYear())}${String(new Date().getUTCMonth() + 1).padStart(2, "0")}`);
  });

  it("is the same every time", async () => {
    expect(await renderPdf({ html, info })).toEqual(await renderPdf({ html, info }));
  });

  it("refuses a date without a time zone", async () => {
    await expect(renderPdf({ html, info: { ...info, createdAt: "2026-02-26" } })).rejects.toThrow(
      "needs a date",
    );
  });
});
