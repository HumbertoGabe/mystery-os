import { decodeUtf8 } from "../../shared/text.ts";
import { fromBase64, toBase64, toHex } from "../crypto/bytes.ts";
import type { Result } from "../vfs/types.ts";
import { parseHex } from "./hex.ts";

export const codecs = ["base64", "hex", "xor", "caesar", "vigenere"] as const;
export type Codec = (typeof codecs)[number];
/** XOR takes a text, or bytes as "0x1f2e". Caesar takes the shift, and Vigenère a word. */
export type CodecStep = { codec: Codec; key?: string };
export type CodecErrorCode = "BAD_INPUT" | "BAD_KEY";
export type CodecResult = Result<Uint8Array, { code: CodecErrorCode; step: number }>;

export const needsKey = (codec: Codec) => codec !== "base64" && codec !== "hex";

class CodecFailure extends Error {
  readonly code: CodecErrorCode;

  constructor(code: CodecErrorCode) {
    super(code);
    this.code = code;
  }
}

const encodeText = (text: string) => new TextEncoder().encode(text);

function textOf(bytes: Uint8Array): string {
  const text = decodeUtf8(bytes);
  if (text === null) throw new CodecFailure("BAD_INPUT");
  return text;
}

function decodeBase64(bytes: Uint8Array): Uint8Array {
  const text = textOf(bytes)
    .replace(/\s/g, "")
    .replaceAll("-", "+")
    .replaceAll("_", "/")
    .replace(/=+$/, "");
  if (!/^[A-Za-z0-9+/]*$/.test(text) || text.length % 4 === 1) throw new CodecFailure("BAD_INPUT");
  return fromBase64(text.padEnd(Math.ceil(text.length / 4) * 4, "="));
}

function decodeHex(bytes: Uint8Array): Uint8Array {
  const decoded = parseHex(textOf(bytes));
  if (!decoded) throw new CodecFailure("BAD_INPUT");
  return decoded;
}

function xor(bytes: Uint8Array, key: string): Uint8Array {
  const pattern = /^0x/i.test(key) ? parseHex(key) : encodeText(key);
  if (!pattern || pattern.length === 0) throw new CodecFailure("BAD_KEY");
  return bytes.map((byte, index) => byte ^ (pattern[index % pattern.length] ?? 0));
}

/** Moves the letters A to Z. Everything else, accented letters included, stays as it is. */
function shiftLetters(bytes: Uint8Array, shiftAt: (letterIndex: number) => number): Uint8Array {
  let count = 0;
  const text = textOf(bytes).replace(/[a-z]/gi, (letter) => {
    const base = letter <= "Z" ? 65 : 97;
    const moved = (((letter.charCodeAt(0) - base + shiftAt(count)) % 26) + 26) % 26;
    count += 1;
    return String.fromCharCode(base + moved);
  });
  return encodeText(text);
}

function caesarShift(key: string): number {
  if (!/^-?\d{1,4}$/.test(key.trim())) throw new CodecFailure("BAD_KEY");
  return Number(key);
}

function vigenereShifts(key: string): number[] {
  const letters = key.trim().toUpperCase();
  if (!/^[A-Z]+$/.test(letters)) throw new CodecFailure("BAD_KEY");
  return Array.from(letters, (letter) => letter.charCodeAt(0) - 65);
}

function shiftWith({ codec, key = "" }: CodecStep, bytes: Uint8Array, direction: 1 | -1) {
  if (codec === "caesar") {
    const shift = caesarShift(key);
    return shiftLetters(bytes, () => direction * shift);
  }
  const shifts = vigenereShifts(key);
  return shiftLetters(bytes, (index) => direction * (shifts[index % shifts.length] ?? 0));
}

function decodeStep(step: CodecStep, bytes: Uint8Array): Uint8Array {
  if (step.codec === "base64") return decodeBase64(bytes);
  if (step.codec === "hex") return decodeHex(bytes);
  if (step.codec === "xor") return xor(bytes, step.key ?? "");
  return shiftWith(step, bytes, -1);
}

function encodeStep(step: CodecStep, bytes: Uint8Array): Uint8Array {
  if (step.codec === "base64") return encodeText(toBase64(bytes));
  if (step.codec === "hex") return encodeText(toHex(bytes));
  if (step.codec === "xor") return xor(bytes, step.key ?? "");
  return shiftWith(step, bytes, 1);
}

/** Applies the steps in order. `step` in the error counts from 0. */
export function decodeSteps(input: Uint8Array, steps: CodecStep[]): CodecResult {
  let bytes = input;
  for (const [index, step] of steps.entries()) {
    try {
      bytes = decodeStep(step, bytes);
    } catch (error) {
      if (!(error instanceof CodecFailure)) throw error;
      return { ok: false, error: { code: error.code, step: index } };
    }
  }
  return { ok: true, value: bytes };
}

/** For authors: what `decodeSteps` turns back with the same steps. Throws on a bad key. */
export function encodeSteps(input: Uint8Array, steps: CodecStep[]): Uint8Array {
  return steps.reduceRight((bytes, step) => encodeStep(step, bytes), input);
}
