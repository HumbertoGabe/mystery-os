import { unzipSync } from "fflate";
import type { Result } from "../vfs/types.ts";

export type ArchiveItem = { path: string; bytes: Uint8Array };
export type ArchiveErrorCode = "NOT_AN_ARCHIVE" | "DAMAGED" | "TOO_LARGE" | "UNSUPPORTED";

const MAX_BYTES = 150 * 1024 * 1024;
const MAX_FILES = 2000;

/** Decided by the bytes. The name of the file does not matter. */
export function isZip(bytes: Uint8Array): boolean {
  const [a, b, c, d] = bytes;
  return a === 0x50 && b === 0x4b && ((c === 3 && d === 4) || (c === 5 && d === 6));
}

function isSafePath(path: string): boolean {
  return path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

class ArchiveFailure extends Error {
  readonly code: ArchiveErrorCode;

  constructor(code: ArchiveErrorCode) {
    super(code);
    this.code = code;
  }
}

export function extractZip(bytes: Uint8Array): Result<ArchiveItem[], ArchiveErrorCode> {
  if (!isZip(bytes)) return { ok: false, error: "NOT_AN_ARCHIVE" };
  let total = 0;
  const seen = new Set<string>();
  try {
    const files = unzipSync(bytes, {
      filter: ({ name, originalSize, compression }) => {
        if (name.endsWith("/")) return false;
        total += originalSize;
        if (total > MAX_BYTES || seen.size >= MAX_FILES) throw new ArchiveFailure("TOO_LARGE");
        if (compression !== 0 && compression !== 8) throw new ArchiveFailure("UNSUPPORTED");
        if (!isSafePath(name) || seen.has(name)) throw new ArchiveFailure("DAMAGED");
        seen.add(name);
        return true;
      },
    });
    return { ok: true, value: Object.entries(files).map(([path, data]) => ({ path, bytes: data })) };
  } catch (error) {
    return { ok: false, error: error instanceof ArchiveFailure ? error.code : "DAMAGED" };
  }
}
