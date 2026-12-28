export type FoundText = { offset: number; text: string };

const SHORTEST = 4;

/** Printable ASCII, plus the accented letters of Portuguese when written in UTF-8. */
const PRINTABLE = /(?:[\x20-\x7e]|\xc3[\x80-\xbf])+/g;

export function findStrings(bytes: Uint8Array, shortest = SHORTEST): FoundText[] {
  const CHUNK = 0x8000;
  let binary = "";
  for (let index = 0; index < bytes.length; index += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(index, index + CHUNK));
  }
  const decoder = new TextDecoder();
  const found: FoundText[] = [];
  for (const { index, 0: run } of binary.matchAll(PRINTABLE)) {
    const text = decoder.decode(bytes.subarray(index, index + run.length));
    if (text.length >= shortest) found.push({ offset: index, text });
  }
  return found;
}
