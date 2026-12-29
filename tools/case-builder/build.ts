import { readPackage, writePackage } from "../../src/case-engine/package.ts";
import type {
  CaseContent,
  Decision,
  DeletedFile,
  Ending,
  EntryRecord,
  Question,
  Interview,
  OfficialRequest,
  Revelation,
  Sheet,
  Transcript,
} from "../../src/case-engine/schemas.ts";
import { IV_BYTES, KEY_BYTES } from "../../src/services/crypto/aes.ts";
import { toBase64 } from "../../src/services/crypto/bytes.ts";
import {
  contentBytes,
  resolveItem,
  sealDeleted,
  sealEnding,
  sealQuestion,
  sealSheet,
} from "./seal.ts";
import { withHeaders } from "./headers.ts";
import { nameItem, originOf } from "./items.ts";
import {
  INCLUDE,
  OMIT,
  type CaseSource,
  type SourceDecision,
  type SourceNode,
  type SourceVolume,
} from "./source.ts";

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

  const sealing = { random, iterations: kdfIterations };

  const addVolume = async (volume: SourceVolume) => {
    const rootId = `${volume.id}-root`;
    const addNode = async (node: SourceNode, parentId: string) => {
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
        for (const child of node.children) await addNode(child, node.id);
        return;
      }
      const bytes = await contentBytes(node.content, sealing);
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
    for (const node of volume.children) await addNode(node, rootId);
    return { id: volume.id, name: volume.name, rootId };
  };

  // One at a time, so that a fixed random source always gives the same package.
  const volumes: CaseContent["volumes"] = [];
  for (const volume of source.devices.flatMap((device) => device.volumes)) {
    volumes.push(await addVolume(volume));
  }
  const questions: Question[] = [];
  for (const question of source.questions) questions.push(await sealQuestion(question, sealing));
  const endings: Ending[] = [];
  for (const ending of source.endings) {
    endings.push(await sealEnding(ending, source.questions, sealing));
  }

  const sheets: Sheet[] = [];
  const { lists = [], sheets: sourceSheets = [] } = source.sheets ?? {};
  for (const sheet of sourceSheets) sheets.push(await sealSheet(sheet, lists, sealing));

  const deleted: DeletedFile[] = [];
  for (const file of source.deleted ?? []) deleted.push(await sealDeleted(file, sealing));

  const transcripts: Transcript[] = [];
  for (const { item, text } of source.transcripts ?? []) {
    transcripts.push({ itemId: await resolveItem(item), text });
  }

  const interviews: Interview[] = [];
  for (const { startsHidden = false, confrontations, ...rest } of source.interviews ?? []) {
    const resolved = confrontations.map(async ({ accepts, ...one }) => ({
      ...one,
      accepts: await Promise.all(accepts.map(resolveItem)),
    }));
    interviews.push({ ...rest, startsHidden, confrontations: await Promise.all(resolved) });
  }

  const requests: OfficialRequest[] = [];
  for (const { startsHidden = false, accepts, ...rest } of source.requests ?? []) {
    requests.push({ ...rest, startsHidden, accepts: await Promise.all(accepts.map(resolveItem)) });
  }

  const completeDecision = (decision: SourceDecision): Decision =>
    decision.kind === "version"
      ? decision
      : {
          ...decision,
          options: [
            { id: INCLUDE, label: "Incluir no laudo" },
            { id: OMIT, label: "Deixar de fora" },
          ],
        };

  const revelations: Revelation[] = [];
  for (const { text, items } of source.revelations ?? []) {
    const sources = items.map(async (item) => ({
      itemId: await resolveItem(item),
      originId: originOf(item),
      name: nameItem(source, item),
    }));
    revelations.push({ text, sources: await Promise.all(sources) });
  }

  const content: CaseContent = {
    briefing: source.briefing,
    people: source.people,
    devices: source.devices.map(({ volumes: own, ...device }) => ({
      ...device,
      volumeIds: own.map(({ id }) => id),
    })),
    volumes,
    entries,
    mail: withHeaders(source.mail),
    conversations: source.conversations,
    rules: source.rules,
    hints: source.hints,
    report: {
      questions,
      endings,
      ...(source.groups && { groups: source.groups }),
      ...(source.decisions && { decisions: source.decisions.map(completeDecision) }),
      defaultEnding: source.defaultEnding,
      ...(source.resolution !== undefined && { resolution: source.resolution }),
      ...(revelations.length > 0 && { revelations }),
    },
    ...(source.sheets && { sheets: { lists, sheets } }),
    ...(source.interviews && { interviews }),
    ...(source.requests && { requests }),
    ...(source.transcripts && { transcripts }),
    ...(source.map && { map: source.map }),
    ...(source.deleted && { deleted }),
    ...(source.tables && {
      tables: source.tables.map(({ startsHidden = false, ...table }) => ({
        ...table,
        startsHidden,
      })),
    }),
    ...(source.pages && { pages: source.pages }),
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
