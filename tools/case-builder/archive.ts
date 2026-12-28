import { unzipSync, zipSync } from "fflate";
import { z } from "zod";
import { decrypt, encrypt, IV_BYTES, KEY_BYTES } from "../../src/services/crypto/aes.ts";
import { fromBase64, toBase64 } from "../../src/services/crypto/bytes.ts";

// The author's working files, packed like the content of a case: unreadable by accident, not secret.

const manifestSchema = z.strictObject({
  kind: z.literal("mystery-author"),
  formatVersion: z.literal(1),
  packing: z.strictObject({ key: z.base64(), iv: z.base64() }),
});

/** Paths use "/" and are relative to the author's folder. */
export type AuthorFiles = Record<string, Uint8Array>;

export async function packAuthorFiles(files: AuthorFiles): Promise<Uint8Array> {
  const key = crypto.getRandomValues(new Uint8Array(KEY_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const manifest: z.infer<typeof manifestSchema> = {
    kind: "mystery-author",
    formatVersion: 1,
    packing: { key: toBase64(key), iv: toBase64(iv) },
  };
  return zipSync(
    {
      "manifest.json": new TextEncoder().encode(JSON.stringify(manifest)),
      "content.bin": await encrypt(zipSync(files), key, iv),
    },
    { level: 0 },
  );
}

export async function unpackAuthorFiles(data: Uint8Array): Promise<AuthorFiles> {
  const { "manifest.json": manifestBytes, "content.bin": sealed } = unzipSync(data);
  if (!manifestBytes || !sealed) throw new Error("Not an author archive");
  const { packing } = manifestSchema.parse(JSON.parse(new TextDecoder().decode(manifestBytes)));
  const packed = await decrypt(sealed, fromBase64(packing.key), fromBase64(packing.iv));
  if (!packed) throw new Error("Damaged author archive");
  const files = unzipSync(packed);
  for (const path of Object.keys(files)) {
    if (path.includes("\\") || path.split("/").includes("..") || /^([a-z]:|\/)/i.test(path)) {
      throw new Error("Unsafe path in the author archive");
    }
  }
  return files;
}
