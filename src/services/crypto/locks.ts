import { zipSync } from "fflate";
import { z } from "zod";
import { extractZip } from "../forensics/archives.ts";
import { decrypt, encrypt, IV_BYTES } from "./aes.ts";
import { fromBase64, toBase64 } from "./bytes.ts";
import { normalizePassword } from "./canonical.ts";
import { deriveBits, SALT_BYTES } from "./kdf.ts";

// "MOSLOCK1", header length (4 bytes, big-endian), header (JSON), ciphertext.
// The header travels with the bytes, so the file still opens after being copied or extracted.
const MAGIC = new TextEncoder().encode("MOSLOCK1");
const PREFIX = MAGIC.length + 4;

const headerSchema = z.strictObject({
  lockId: z.string(),
  normalization: z.enum(["relaxed", "exact"]),
  iterations: z.int().min(1).max(10_000_000),
  salt: z.base64(),
  iv: z.base64().length(16),
});

export type LockHeader = z.infer<typeof headerSchema>;
export type LockedContent = { name: string; bytes: Uint8Array };

export function readLock(bytes: Uint8Array): { header: LockHeader; sealed: Uint8Array } | null {
  if (bytes.length < PREFIX || MAGIC.some((byte, index) => bytes[index] !== byte)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = PREFIX + view.getUint32(MAGIC.length);
  if (end > bytes.length) return null;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(PREFIX, end));
    const header = headerSchema.safeParse(JSON.parse(text));
    return header.success ? { header: header.data, sealed: bytes.subarray(end) } : null;
  } catch {
    return null;
  }
}

/** Null for a wrong password and for damaged data alike, so that neither reveals anything. */
export async function openLock(bytes: Uint8Array, password: string): Promise<LockedContent | null> {
  const lock = readLock(bytes);
  if (!lock) return null;
  const { normalization, salt, iterations, iv } = lock.header;
  const text = normalizePassword(password, normalization);
  const key = await deriveBits(text, fromBase64(salt), iterations);
  const packed = await decrypt(lock.sealed, key, fromBase64(iv));
  const files = packed && extractZip(packed);
  const file = files?.ok ? files.value[0] : undefined;
  return file ? { name: file.path, bytes: file.bytes } : null;
}

export type NewLock = {
  lockId: string;
  password: string;
  normalization: LockHeader["normalization"];
  iterations: number;
  random: (length: number) => Uint8Array;
};

export async function createLock(content: LockedContent, options: NewLock): Promise<Uint8Array> {
  const { lockId, password, normalization, iterations, random } = options;
  const salt = random(SALT_BYTES);
  const iv = random(IV_BYTES);
  const key = await deriveBits(normalizePassword(password, normalization), salt, iterations);
  const packed = zipSync({ [content.name]: content.bytes }, { mtime: "1980-01-01T12:00:00" });
  const sealed = await encrypt(packed, key, iv);
  const header = new TextEncoder().encode(
    JSON.stringify({
      lockId,
      normalization,
      iterations,
      salt: toBase64(salt),
      iv: toBase64(iv),
    } satisfies LockHeader),
  );
  const file = new Uint8Array(PREFIX + header.length + sealed.length);
  file.set(MAGIC);
  new DataView(file.buffer).setUint32(MAGIC.length, header.length);
  file.set(header, PREFIX);
  file.set(sealed, PREFIX + header.length);
  return file;
}
