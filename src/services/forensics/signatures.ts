import { readLock } from "../crypto/locks.ts";
import { extensionOf } from "../vfs/names.ts";
import { isZip } from "./archives.ts";

export type FileFormat =
  | "jpeg" | "png" | "gif" | "webp" | "bmp" | "pdf" | "zip" | "gzip" | "7z" | "rar"
  | "mp3" | "wav" | "mp4" | "sqlite" | "exe" | "protected";

export type Signature = { format: FileFormat; label: string; extensions: string[] };

const formats: Record<FileFormat, Omit<Signature, "format">> = {
  jpeg: { label: "Imagem JPEG", extensions: ["jpg", "jpeg"] },
  png: { label: "Imagem PNG", extensions: ["png"] },
  gif: { label: "Imagem GIF", extensions: ["gif"] },
  webp: { label: "Imagem WebP", extensions: ["webp"] },
  bmp: { label: "Imagem BMP", extensions: ["bmp"] },
  pdf: { label: "Documento PDF", extensions: ["pdf"] },
  zip: { label: "Arquivo ZIP", extensions: ["zip", "docx", "xlsx", "pptx", "odt", "cam"] },
  gzip: { label: "Arquivo GZIP", extensions: ["gz", "tgz"] },
  "7z": { label: "Arquivo 7-Zip", extensions: ["7z"] },
  rar: { label: "Arquivo RAR", extensions: ["rar"] },
  mp3: { label: "Áudio MP3", extensions: ["mp3"] },
  wav: { label: "Áudio WAV", extensions: ["wav"] },
  mp4: { label: "Vídeo MP4", extensions: ["mp4", "m4a", "mov"] },
  sqlite: { label: "Banco de dados SQLite", extensions: ["db", "sqlite", "sqlite3"] },
  exe: { label: "Programa do Windows", extensions: ["exe", "dll"] },
  protected: { label: "Arquivo protegido do Cofre", extensions: ["cofre"] },
};

/** [offset, bytes as Latin-1 text]. Every part must match. */
const marks: [FileFormat, ...[number, string][]][] = [
  ["jpeg", [0, "\xff\xd8\xff"]],
  ["png", [0, "\x89PNG\r\n\x1a\n"]],
  ["gif", [0, "GIF87a"]],
  ["gif", [0, "GIF89a"]],
  ["webp", [0, "RIFF"], [8, "WEBP"]],
  ["wav", [0, "RIFF"], [8, "WAVE"]],
  ["pdf", [0, "%PDF-"]],
  ["gzip", [0, "\x1f\x8b\x08"]],
  ["7z", [0, "7z\xbc\xaf\x27\x1c"]],
  ["rar", [0, "Rar!\x1a\x07"]],
  ["sqlite", [0, "SQLite format 3\0"]],
  ["mp4", [4, "ftyp"]],
  ["mp3", [0, "ID3"]],
  ["exe", [0, "MZ"], [0x4e, "This program"]],
  // Two letters are weak evidence, so the reserved zeros must be there too.
  ["bmp", [0, "BM"], [6, "\0\0\0\0"]],
];

/** Decided by the bytes alone. Null when no known signature is there, as in plain text. */
export function identify(bytes: Uint8Array): Signature | null {
  const found = readLock(bytes)
    ? "protected"
    : isZip(bytes)
      ? "zip"
      : marks.find(([, ...parts]) =>
          parts.every(([offset, text]) =>
            Array.from(text).every((char, index) => bytes[offset + index] === char.charCodeAt(0)),
          ),
        )?.[0];
  return found === undefined ? null : { format: found, ...formats[found] };
}

/** What the player reads, in every tool. */
export function describeType(name: string, bytes: Uint8Array): string {
  const signature = identify(bytes);
  if (signature) {
    const isExpected = signature.extensions.includes(extensionOf(name));
    return signature.label + (isExpected ? "" : " (não combina com a extensão)");
  }
  if (bytes.length === 0) return "Vazio";
  return bytes.includes(0) ? "Dados sem assinatura conhecida" : "Texto";
}
