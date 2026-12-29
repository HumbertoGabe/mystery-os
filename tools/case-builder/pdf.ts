import { showHtml, withPage } from "./render.ts";

export type PdfInfo = {
  title?: string;
  author?: string;
  subject?: string;
  /** The program where it was written, and the one that saved it as PDF. Invent both. */
  creator: string;
  producer: string;
  /** With the time zone, such as 2026-02-26T10:15:00-04:00. */
  createdAt: string;
  /** The same as `createdAt` when it is missing. */
  modifiedAt?: string;
};

function pdfDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})([+-]\d{2}):(\d{2})$/.exec(date);
  if (!match) throw new Error(`A PDF needs a date such as 2026-02-26T10:15:00-04:00, not ${date}`);
  const [, ...parts] = match;
  return `(D:${parts.slice(0, 6).join("")}${parts[6] ?? ""}'${parts[7] ?? ""}')`;
}

/** UTF-16 in hexadecimal, which needs no escaping. */
const pdfText = (text: string) =>
  `<FEFF${Array.from({ length: text.length }, (_, index) =>
    text.charCodeAt(index).toString(16).toUpperCase().padStart(4, "0"),
  ).join("")}>`;

function infoObject({ createdAt, modifiedAt = createdAt, ...texts }: PdfInfo): string {
  const { title, author, subject, creator, producer } = texts;
  const lines = Object.entries({ Title: title, Author: author, Subject: subject, Creator: creator, Producer: producer })
    .flatMap(([name, value]) => (value === undefined ? [] : [`/${name} ${pdfText(value)}`]));
  return `<<${[...lines, `/CreationDate ${pdfDate(createdAt)}`, `/ModDate ${pdfDate(modifiedAt)}`].join("\n")}>>`;
}

/**
 * Edge writes its own name and the real date in the file. They are replaced, not only hidden by a
 * newer version of the object, because the hex viewer would still show them.
 */
function replaceInfo(pdf: Uint8Array, info: PdfInfo): Uint8Array {
  // One character for each byte.
  const text = Buffer.from(pdf).toString("latin1");
  const id = /\/Info (\d+) 0 R/.exec(text)?.[1];
  const start = text.indexOf(`\n${id ?? ""} 0 obj\n`) + 1;
  const end = text.indexOf("endobj", start);
  const table = text.lastIndexOf("\nxref\n") + 1;
  if (id === undefined || start === 0 || table === 0) throw new Error("Edge wrote an unknown PDF");
  const object = `${id} 0 obj\n${infoObject(info)}\n`;
  const shift = object.length - (end - start);
  const tail = text
    .slice(table)
    .replace(/^(\d{10}) 00000 n/gm, (_, offset: string) =>
      `${String(Number(offset) > start ? Number(offset) + shift : Number(offset)).padStart(10, "0")} 00000 n`,
    )
    .replace(/startxref\n\d+/, `startxref\n${String(table + shift)}`);
  return new Uint8Array(
    Buffer.from(text.slice(0, start) + object + text.slice(end, table) + tail, "latin1"),
  );
}

/** A4, with the text and the fonts inside. `html` is the body of the page, with its own <style>. */
export async function renderPdf({ html, info }: { html: string; info: PdfInfo }): Promise<Uint8Array> {
  // Before opening Edge, so that a wrong date fails at once.
  infoObject(info);
  return withPage({ width: 794, height: 1123 }, async (page) => {
    await showHtml(page, html);
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "20mm", bottom: "20mm", left: "18mm", right: "18mm" },
    });
    return replaceInfo(new Uint8Array(pdf), info);
  });
}
