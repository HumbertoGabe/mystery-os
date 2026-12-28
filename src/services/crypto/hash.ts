import { toHex } from "./bytes.ts";
import { derivationText } from "./canonical.ts";

export async function sha256(bytes: Uint8Array): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(bytes))));
}

/** The stable ID of an item extracted or decrypted from another. Uses IDs without the case. */
export async function derivedItemId(
  parentItemId: string,
  method: "extract" | "decrypt",
  innerPath = "",
): Promise<string> {
  const text = derivationText(parentItemId, method, innerPath);
  return `d-${(await sha256(new TextEncoder().encode(text))).slice(0, 16)}`;
}
