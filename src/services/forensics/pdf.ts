import type { PDFDocumentProxy } from "pdfjs-dist";
import type { MetadataField } from "./metadata.ts";
import { identify } from "./signatures.ts";

/** Judged by the bytes. The name does not matter. */
export const isPdf = (bytes: Uint8Array): boolean => identify(bytes)?.format === "pdf";

/** Large, so it is loaded with the first PDF. This build also runs in Node.js, for the case tools. */
async function load() {
  const library = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    library.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
      import.meta.url,
    ).href;
  }
  return library;
}

export type OpenPdf = {
  library: Awaited<ReturnType<typeof load>>;
  document: PDFDocumentProxy;
  close: () => void;
};

/** Null when it is not a PDF, is broken or asks for a password. */
export async function openPdf(bytes: Uint8Array): Promise<OpenPdf | null> {
  if (!isPdf(bytes)) return null;
  const library = await load();
  // A copy, because the library takes the bytes away from whoever gives them.
  const task = library.getDocument({ data: bytes.slice(), verbosity: library.VerbosityLevel.ERRORS });
  const close = () => {
    task.destroy().catch(() => undefined);
  };
  try {
    return { library, document: await task.promise, close };
  } catch {
    close();
    return null;
  }
}

async function using<T>(bytes: Uint8Array, read: (document: PDFDocumentProxy) => Promise<T>) {
  const pdf = await openPdf(bytes);
  if (!pdf) return null;
  try {
    return await read(pdf.document);
  } catch {
    // It opened, but some page is damaged.
    return null;
  } finally {
    pdf.close();
  }
}

/** The text of all pages, as selecting it would give, including what a drawing covers. */
export function readPdfText(bytes: Uint8Array): Promise<string | null> {
  return using(bytes, async (document) => {
    const pages: string[] = [];
    for (let number = 1; number <= document.numPages; number += 1) {
      const { items } = await (await document.getPage(number)).getTextContent();
      const text = items.map((item) => ("str" in item ? `${item.str}${item.hasEOL ? "\n" : ""}` : ""));
      pages.push(text.join("").trimEnd());
    }
    return pages.join("\n\n");
  });
}

const fields = [
  "Title",
  "Author",
  "Subject",
  "Keywords",
  "Creator",
  "Producer",
  "CreationDate",
  "ModDate",
  "PDFFormatVersion",
];

/** "D:20260227224109-03'00'" is 2026-02-27 22:41:09 -03:00. Nothing is converted. */
function readableDate(raw: string): string {
  const match =
    /^(?:D:)?(\d{4})(\d{2})(\d{2})(?:(\d{2})(\d{2})(\d{2})?)?(?:(Z)|([+-]\d{2})'?(\d{2})?)?/.exec(raw);
  if (!match) return raw;
  const [, year, month, day, hours, minutes, seconds, utc, zone, zoneMinutes = "00"] = match;
  const parts = [[year, month, day].join("-")];
  if (hours !== undefined) {
    parts.push([hours, minutes, seconds].filter((part) => part !== undefined).join(":"));
  }
  if (utc !== undefined) parts.push("+00:00");
  if (zone !== undefined) parts.push(`${zone}:${zoneMinutes}`);
  return parts.join(" ");
}

export async function readPdfInfo(bytes: Uint8Array): Promise<MetadataField[]> {
  const found = await using(bytes, async (document) => {
    const info = (await document.getMetadata()).info as Record<string, unknown>;
    const written = fields.flatMap((name) => {
      const value = info[name];
      if (typeof value !== "string" || value.trim() === "") return [];
      return { group: "pdf", name, value: name.endsWith("Date") ? readableDate(value) : value.trim() };
    });
    return [...written, { group: "pdf", name: "PageCount", value: String(document.numPages) }];
  });
  return found ?? [];
}
