export const KEY_BYTES = 32;
export const IV_BYTES = 12;

/** Web Crypto needs its own buffer, not a view into a larger or shared one. */
const own = (bytes: Uint8Array) => new Uint8Array(bytes);

function importKey(key: Uint8Array, usage: "encrypt" | "decrypt"): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", own(key), "AES-GCM", false, [usage]);
}

export async function encrypt(
  data: Uint8Array,
  key: Uint8Array,
  iv: Uint8Array,
): Promise<Uint8Array<ArrayBuffer>> {
  const algorithm = { name: "AES-GCM", iv: own(iv) };
  return new Uint8Array(
    await crypto.subtle.encrypt(algorithm, await importKey(key, "encrypt"), own(data)),
  );
}

/** Null when the key is wrong or damaged, or the data was changed; AES-GCM cannot tell which. */
export async function decrypt(
  data: Uint8Array,
  key: Uint8Array,
  iv: Uint8Array,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const algorithm = { name: "AES-GCM", iv: own(iv) };
  try {
    // A damaged file may have a key of the wrong size.
    const imported = await importKey(key, "decrypt");
    return new Uint8Array(await crypto.subtle.decrypt(algorithm, imported, own(data)));
  } catch {
    return null;
  }
}
