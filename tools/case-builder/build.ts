import { readPackage, writePackage } from "../../src/case-engine/package.ts";
import type { CaseContent, EntryRecord } from "../../src/case-engine/schemas.ts";
import { IV_BYTES, KEY_BYTES } from "../../src/services/crypto/aes.ts";
import { toBase64 } from "../../src/services/crypto/bytes.ts";
import type { CaseSource, SourceNode, SourceVolume } from "./source.ts";

export type RandomBytes = (length: number) => Uint8Array;

export type BuildOptions = {
  /** Only the public fixture replaces this, to be reproducible. */
  random?: RandomBytes;
  kdfIterations?: number;
};

export const DEFAULT_KDF_ITERATIONS = 600_000;

const secureRandom: RandomBytes = (length) => crypto.getRandomValues(new Uint8Array(length));

export async function buildCase(
  source: CaseSource,
  { random = secureRandom, kdfIterations = DEFAULT_KDF_ITERATIONS }: BuildOptions = {},
): Promise<Uint8Array> {
  const blobs = new Map<string, Uint8Array>();
  const entries: EntryRecord[] = [];

  const addVolume = (volume: SourceVolume): CaseContent["volumes"][number] => {
    const rootId = `${volume.id}-root`;
    const addNode = (node: SourceNode, parentId: string) => {
      const base = {
        id: node.id,
        volumeId: volume.id,
        parentId,
        name: node.name.normalize("NFC"),
        createdAt: node.createdAt ?? volume.time,
        modifiedAt: node.modifiedAt ?? volume.time,
        ...(node.accessedAt !== undefined && { accessedAt: node.accessedAt }),
        isHidden: node.isHidden ?? false,
      };
      if ("children" in node) {
        entries.push({ ...base, kind: "directory" });
        for (const child of node.children) addNode(child, node.id);
        return;
      }
      const bytes =
        typeof node.content === "string" ? new TextEncoder().encode(node.content) : node.content;
      const blobId = `b-${String(blobs.size + 1).padStart(4, "0")}`;
      blobs.set(blobId, bytes);
      entries.push({ ...base, kind: "file", size: bytes.length, blobId });
    };
    entries.push({
      id: rootId,
      volumeId: volume.id,
      parentId: null,
      name: "",
      createdAt: volume.time,
      modifiedAt: volume.time,
      isHidden: false,
      kind: "directory",
    });
    for (const node of volume.children) addNode(node, rootId);
    return { id: volume.id, name: volume.name, rootId };
  };

  const volumes = source.devices.flatMap((device) => device.volumes.map(addVolume));
  const content: CaseContent = {
    briefing: source.briefing,
    people: source.people,
    devices: source.devices.map(({ volumes: own, ...device }) => ({
      ...device,
      volumeIds: own.map(({ id }) => id),
    })),
    volumes,
    entries,
    mail: source.mail,
    conversations: source.conversations,
    rules: source.rules,
    hints: source.hints,
    report: { questions: [], endings: [], defaultEnding: source.defaultEnding },
  };
  const packed = await writePackage({
    manifest: {
      ...source.manifest,
      formatVersion: 1,
      packing: { key: toBase64(random(KEY_BYTES)), iv: toBase64(random(IV_BYTES)) },
      kdfIterations,
    },
    content,
    blobs,
  });

  // The game's own reader has the last word: what it refuses is never delivered.
  const check = await readPackage(packed);
  if (!check.ok) throw new Error(`Invalid case: ${check.error.code} ${check.error.detail}`);
  return packed;
}
