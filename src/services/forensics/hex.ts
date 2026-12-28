export const ROW_BYTES = 16;

export const formatOffset = (offset: number) => offset.toString(16).padStart(8, "0");
export const formatByte = (byte: number) => byte.toString(16).padStart(2, "0");
/** What has no visible character shows as a dot, as in every hex viewer. */
export const printable = (byte: number) =>
  byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : ".";

/** One line of `xxd`: offset, bytes in pairs and text. */
export function formatRow(bytes: Uint8Array, offset: number): string {
  const row = Array.from(bytes.subarray(offset, offset + ROW_BYTES));
  let hex = "";
  row.forEach((byte, index) => {
    hex += formatByte(byte) + (index % 2 === 1 ? " " : "");
  });
  return `${formatOffset(offset)}: ${hex.padEnd(40)} ${row.map(printable).join("")}`;
}

/** "1a2b", "1A 2B" or "0x1a2b". Null when it is not whole bytes. */
export function parseHex(text: string): Uint8Array<ArrayBuffer> | null {
  const digits = text.replace(/0x|[\s:,-]/gi, "");
  if (digits.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(digits)) return null;
  return Uint8Array.from(digits.match(/../g) ?? [], (pair) => parseInt(pair, 16));
}

/** Decimal, or hexadecimal with "0x" or "h". Null when it is not a position. */
export function parseOffset(text: string): number | null {
  const clean = text.trim().toLowerCase();
  if (/^\d+$/.test(clean)) return Number(clean);
  const digits = /^(?:0x([0-9a-f]+)|([0-9a-f]+)h)$/.exec(clean);
  return digits ? parseInt(digits[1] ?? digits[2] ?? "", 16) : null;
}

/** First match at or after `from`. -1 when there is none. */
export function indexOfBytes(bytes: Uint8Array, wanted: Uint8Array, from = 0): number {
  const [first] = wanted;
  if (first === undefined) return -1;
  let at = bytes.indexOf(first, from);
  while (at !== -1 && at + wanted.length <= bytes.length) {
    let length = 1;
    while (length < wanted.length && bytes[at + length] === wanted[length]) length += 1;
    if (length === wanted.length) return at;
    at = bytes.indexOf(first, at + 1);
  }
  return -1;
}
