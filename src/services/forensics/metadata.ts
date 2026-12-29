import exifr from "exifr";
import { isPdf, readPdfInfo } from "./pdf.ts";

/** `name` is the technical name of the field, such as DateTimeOriginal. */
export type MetadataField = { group: string; name: string; value: string };

function format(value: unknown): string | null {
  if (typeof value === "string") return value.replaceAll("\0", "").trim() || null;
  if (typeof value === "number") return String(Number(value.toFixed(6)));
  if (typeof value === "boolean") return String(value);
  if (ArrayBuffer.isView(value)) return null;
  if (Array.isArray(value)) {
    const parts = value.map(format);
    return parts.includes(null) ? null : parts.join(", ") || null;
  }
  return null;
}

/**
 * Embedded data only. Dates come back exactly as written: they have no time zone, so converting
 * them would make the result depend on the player's computer.
 */
export async function readMetadata(bytes: Uint8Array): Promise<MetadataField[]> {
  if (isPdf(bytes)) return readPdfInfo(bytes);
  let groups: unknown;
  try {
    groups = await exifr.parse(new Uint8Array(bytes), {
      reviveValues: false,
      mergeOutput: false,
      tiff: true,
      exif: true,
      gps: true,
      iptc: true,
      xmp: true,
      ihdr: true,
      jfif: false,
      icc: false,
    });
  } catch {
    // Not an image, or a damaged one: to the player, both have no readable metadata.
    return [];
  }
  if (typeof groups !== "object" || groups === null) return [];
  return Object.entries(groups).flatMap(([group, fields]: [string, unknown]) => {
    if (typeof fields !== "object" || fields === null) return [];
    return Object.entries(fields).flatMap(([name, raw]: [string, unknown]) => {
      const value = format(raw);
      return value === null ? [] : [{ group, name, value }];
    });
  });
}
