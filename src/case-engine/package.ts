import { unzipSync, zipSync, type Zippable } from "fflate";
import type { z } from "zod";
import { decrypt, encrypt } from "../services/crypto/aes.ts";
import { fromBase64 } from "../services/crypto/bytes.ts";
import type { Result } from "../services/vfs/types.ts";
import { findBrokenReferences } from "./references.ts";
import {
  contentSchemas,
  optionalSchemas,
  manifestSchema,
  type CaseContent,
  type CasePackage,
  type Manifest,
} from "./schemas.ts";

export const packageLimits = {
  packedBytes: 60 * 1024 * 1024,
  unpackedBytes: 150 * 1024 * 1024,
  files: 2000,
};

export type PackageErrorCode = "NOT_A_PACKAGE" | "TOO_LARGE" | "NEWER_FORMAT" | "INVALID_CONTENT";
/** `detail` has IDs and field paths only, so it can be logged. */
export type PackageError = { code: PackageErrorCode; detail: string };

class PackageFailure extends Error {
  readonly code: PackageErrorCode;
  readonly detail: string;

  constructor(code: PackageErrorCode, detail: string) {
    super(code);
    this.code = code;
    this.detail = detail;
  }
}

const BLOB_NAME = /^blobs\/([a-z0-9][a-z0-9-]{0,63})$/;

function unzip(
  data: Uint8Array,
  isAllowed: (name: string) => boolean,
): Record<string, Uint8Array | undefined> {
  const seen = new Set<string>();
  let total = 0;
  try {
    return unzipSync(data, {
      // Runs on the directory of the ZIP, before anything is extracted.
      filter: ({ name, originalSize }) => {
        total += originalSize;
        if (seen.has(name) || !isAllowed(name)) throw new PackageFailure("INVALID_CONTENT", "zip entry");
        seen.add(name);
        if (seen.size > packageLimits.files + 10 || total > packageLimits.unpackedBytes) {
          throw new PackageFailure("TOO_LARGE", "unpacked");
        }
        return true;
      },
    });
  } catch (error) {
    if (error instanceof PackageFailure) throw error;
    throw new PackageFailure("NOT_A_PACKAGE", "zip");
  }
}

function parseJson(bytes: Uint8Array | undefined, name: string): unknown {
  try {
    if (bytes) return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    // Falls through: missing and unreadable files are the same to the player.
  }
  throw new PackageFailure("INVALID_CONTENT", name);
}

function validate<T>(schema: z.ZodType<T>, value: unknown, name: string): T {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  const path = parsed.error.issues[0]?.path.map(String).join(".") ?? "";
  throw new PackageFailure("INVALID_CONTENT", `${name}:${path}`);
}

function readManifest(bytes: Uint8Array | undefined): Manifest {
  if (!bytes) throw new PackageFailure("NOT_A_PACKAGE", "manifest.json");
  const value = parseJson(bytes, "manifest.json");
  if (typeof value === "object" && value !== null && "formatVersion" in value) {
    const { formatVersion } = value;
    if (typeof formatVersion === "number" && formatVersion > 1) {
      throw new PackageFailure("NEWER_FORMAT", String(formatVersion));
    }
  }
  return validate(manifestSchema, value, "manifest.json");
}

async function open(data: Uint8Array): Promise<CasePackage> {
  if (data.length > packageLimits.packedBytes) throw new PackageFailure("TOO_LARGE", "packed");
  const outer = unzip(data, (name) => name === "manifest.json" || name === "content.bin");
  const manifest = readManifest(outer["manifest.json"]);
  const sealed = outer["content.bin"];
  if (!sealed) throw new PackageFailure("INVALID_CONTENT", "content.bin");
  const { key, iv } = manifest.packing;
  const packed = await decrypt(sealed, fromBase64(key), fromBase64(iv));
  if (!packed) throw new PackageFailure("INVALID_CONTENT", "content.bin");

  const inner = unzip(packed, (name) => name in contentSchemas || name in optionalSchemas || BLOB_NAME.test(name));
  const read = <K extends keyof typeof contentSchemas>(name: K) =>
    validate<z.infer<(typeof contentSchemas)[K]>>(
      contentSchemas[name] as unknown as z.ZodType<z.infer<(typeof contentSchemas)[K]>>,
      parseJson(inner[name], name),
      name,
    );
  const readOptional = <K extends keyof typeof optionalSchemas>(name: K) =>
    inner[name] &&
    validate<z.infer<(typeof optionalSchemas)[K]>>(
      optionalSchemas[name] as unknown as z.ZodType<z.infer<(typeof optionalSchemas)[K]>>,
      parseJson(inner[name], name),
      name,
    );
  const sheets = readOptional("sheets.json");
  const interviews = readOptional("interviews.json");
  const requests = readOptional("requests.json");
  const pages = readOptional("web.json");
  const tables = readOptional("records.json");
  const deleted = readOptional("deleted.json");
  const map = readOptional("map.json");
  const transcripts = readOptional("transcripts.json");
  const { devices, volumes, entries } = read("devices.json");
  const content: CaseContent = {
    briefing: read("briefing.json"),
    people: read("people.json"),
    devices,
    volumes,
    entries,
    mail: read("mail.json"),
    conversations: read("messages.json"),
    rules: read("events.json"),
    hints: read("hints.json"),
    report: read("report.json"),
    ...(sheets && { sheets }),
    ...(interviews && { interviews }),
    ...(requests && { requests }),
    ...(pages && { pages }),
    ...(tables && { tables }),
    ...(deleted && { deleted }),
    ...(map && { map }),
    ...(transcripts && { transcripts }),
  };
  const blobs = new Map<string, Uint8Array>();
  for (const [name, bytes] of Object.entries(inner)) {
    const blobId = BLOB_NAME.exec(name)?.[1];
    if (blobId !== undefined && bytes) blobs.set(blobId, bytes);
  }

  const [problem] = findBrokenReferences(content, blobs);
  if (problem !== undefined) throw new PackageFailure("INVALID_CONTENT", problem);
  return { manifest, content, blobs };
}

/** Reads and checks a whole package in memory. Stores nothing. */
export async function readPackage(data: Uint8Array): Promise<Result<CasePackage, PackageError>> {
  try {
    return { ok: true, value: await open(data) };
  } catch (error) {
    if (!(error instanceof PackageFailure)) throw error;
    return { ok: false, error: { code: error.code, detail: error.detail } };
  }
}

/** The inverse of `readPackage`. The manifest must already carry the packing key. */
export async function writePackage({ manifest, content, blobs }: CasePackage): Promise<Uint8Array> {
  const json = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
  const { devices, volumes, entries } = content;
  const inner: Zippable = {
    "briefing.json": json(content.briefing),
    "people.json": json(content.people),
    "devices.json": json({ devices, volumes, entries }),
    "mail.json": json(content.mail),
    "messages.json": json(content.conversations),
    "events.json": json(content.rules),
    "hints.json": json(content.hints),
    "report.json": json(content.report),
    ...(content.sheets && { "sheets.json": json(content.sheets) }),
    ...(content.interviews && { "interviews.json": json(content.interviews) }),
    ...(content.transcripts && { "transcripts.json": json(content.transcripts) }),
    ...(content.map && { "map.json": json(content.map) }),
    ...(content.deleted && { "deleted.json": json(content.deleted) }),
    ...(content.tables && { "records.json": json(content.tables) }),
    ...(content.pages && { "web.json": json(content.pages) }),
    ...(content.requests && { "requests.json": json(content.requests) }),
    ...Object.fromEntries([...blobs].map(([id, bytes]) => [`blobs/${id}`, bytes])),
  };
  // A fixed date keeps the build time out of the package and the fixture reproducible.
  const options = { mtime: "1980-01-01T12:00:00" };
  const { key, iv } = manifest.packing;
  const sealed = await encrypt(zipSync(inner, options), fromBase64(key), fromBase64(iv));
  const outer = { "manifest.json": json(manifest), "content.bin": sealed };
  return zipSync(outer, { ...options, level: 0 });
}
