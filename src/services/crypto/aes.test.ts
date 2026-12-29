import { expect, it } from "vitest";
import { decrypt, encrypt, IV_BYTES, KEY_BYTES } from "./aes.ts";

it.each([0, 31, 33])("answers null to a key of %i bytes", async (size) => {
  const iv = new Uint8Array(IV_BYTES);
  const sealed = await encrypt(new Uint8Array([1, 2]), new Uint8Array(KEY_BYTES), iv);
  expect(await decrypt(sealed, new Uint8Array(size), iv)).toBeNull();
});
