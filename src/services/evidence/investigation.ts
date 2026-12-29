import { joinPieces } from "../../case-engine/recovery.ts";
import { splitStoredId, storedId } from "../../case-engine/ids.ts";
import type { ToolId } from "../../case-engine/schemas.ts";
import {
  CASE_FOLDER_PREFIX,
  WORKSTATION,
  type CaseProgress,
  type MysteryDatabase,
} from "../../storage/database.ts";
import { decodeText } from "../../shared/text.ts";
import { derivedItemId, sha256 } from "../crypto/hash.ts";
import { openLock, readLock } from "../crypto/locks.ts";
import { extractZip, type ArchiveErrorCode } from "../forensics/archives.ts";
import { extensionOf, freeName } from "../vfs/names.ts";
import { childrenOf, isQuotaError, withDescendants } from "../vfs/tree.ts";
import type {
  Result,
  VfsErrorCode,
  VfsResult,
  VirtualDirectory,
  VirtualEntry,
  VirtualFile,
} from "../vfs/types.ts";
import type { NewFileOrigin, Vfs } from "../vfs/vfs.ts";
import { chainOf, custodyOf, deviceOf, findRecord, openProgress, react, record, type TimeSource } from "./log.ts";
import type { Crop, Custody, DerivedItem, EvidenceItem, Finding } from "./types.ts";

export type InvestigationErrorCode =
  | VfsErrorCode
  | ArchiveErrorCode
  | "NO_ORIGIN"
  | "CASE_NOT_OPEN"
  | "CASE_CLOSED"
  | "NOT_PROTECTED"
  | "WRONG_ORDER"
  | "WRONG_PASSWORD";

export type InvestigationResult<T> = Promise<Result<T, { code: InvestigationErrorCode }>>;

export type Collected = {
  evidence: EvidenceItem;
  isNew: boolean;
  /** The player gave a changed copy, so the original was saved instead. */
  isModified: boolean;
};

export type Note = VirtualFile & {
  /** The first line. Empty in a blank note. */
  title: string;
  /** Kept in the folder of the open case. */
  isOfCase: boolean;
};

export interface Investigation {
  /** Accepts a device file, a copy, or an extracted or decrypted file. */
  collect(fileId: string): InvestigationResult<Collected>;
  /** An e-mail or a chat message of a device, or what the player already heard or opened elsewhere. */
  collectMessage(caseId: string, itemId: string): InvestigationResult<Collected>;
  /** Collects the item first if needed. */
  addFinding(fileId: string, finding: Finding): InvestigationResult<Collected>;
  /** Collects the item first if needed. */
  /** The note says what the picture shows, such as the time of a frame. */
  addCrop(fileId: string, image: string, note?: string): InvestigationResult<Collected>;
  /** For what is not a file, such as a message, and was already collected. */
  addFindingTo(evidenceId: string, finding: Finding): InvestigationResult<Collected>;
  removeFinding(evidenceId: string, index: number): Promise<void>;
  annotate(
    evidenceId: string,
    changes: Partial<Pick<EvidenceItem, "description" | "tags" | "crops" | "noteIds">>,
  ): Promise<void>;
  remove(evidenceId: string): Promise<void>;
  list(caseId: string): Promise<EvidenceItem[]>;
  /** Text files the player wrote, outside the trash. */
  notes(): Promise<Note[]>;
  custody(evidenceId: string): Promise<Custody | null>;
  /** Records the first use of a tool on an item. Does nothing for files without an origin. */
  analyzed(fileId: string, tool: ToolId): Promise<void>;
  /** The player looked at the content. */
  opened(fileId: string): Promise<void>;
  openedMessages(caseId: string, itemIds: string[]): Promise<void>;
  /** Copies like the file system does, and records it when the source is a device. */
  copy(entryId: string, directoryId: string, name: string): InvestigationResult<VirtualEntry>;
  /** Into a new folder: beside the archive or, for a device, in the case folder. */
  extract(fileId: string): InvestigationResult<VirtualDirectory>;
  unlock(fileId: string, password: string): InvestigationResult<VirtualFile>;
  /** Puts a deleted file in the case folder. The order has the position of each piece. */
  recover(caseId: string, itemId: string, order: number[]): InvestigationResult<VirtualFile>;
  passwords(caseId: string): Promise<string[]>;
  addPassword(caseId: string, text: string): Promise<void>;
  removePassword(caseId: string, text: string): Promise<void>;
  saveTime(): Promise<void>;
}

const MAX_TITLE = 80;

/** The first line with something written. */
function titleOf(bytes: Uint8Array | undefined): string {
  const lines = decodeText(bytes?.subarray(0, 2000) ?? new Uint8Array()).split(/\r?\n/);
  const line = lines.map((one) => one.replace(/^[#\s]+/, "").trim()).find((one) => one !== "");
  return (line ?? "").slice(0, MAX_TITLE);
}

/** Thrown inside a transaction so that it rolls back, then turned into a result. */
class InvestigationFailure extends Error {
  readonly code: InvestigationErrorCode;

  constructor(code: InvestigationErrorCode) {
    super(code);
    this.code = code;
  }
}

type Identity = { caseId: string; itemId: string; isModified: boolean; originalBlobId: string };

/** Null for files the player made. */
function identify(file: VirtualFile): Identity | null {
  const id = splitStoredId(file.origin?.itemId ?? file.id);
  const originalBlobId = file.origin?.initialBlobId ?? file.blobId;
  return id && { ...id, isModified: file.blobId !== originalBlobId, originalBlobId };
}

type NewDerived = { item: Omit<DerivedItem, "name">; origin: NewFileOrigin };

export function createInvestigation(
  db: MysteryDatabase,
  vfs: Vfs,
  clock: TimeSource,
): Investigation {
  const transact = <T>(mode: "r" | "rw", work: () => Promise<T>): Promise<T> =>
    db.transaction(mode, db.tables, async () => work());

  async function attempt<T>(work: () => Promise<T>): InvestigationResult<T> {
    try {
      return { ok: true, value: await work() };
    } catch (error) {
      if (error instanceof InvestigationFailure) return { ok: false, error: { code: error.code } };
      if (isQuotaError(error)) return { ok: false, error: { code: "QUOTA_EXCEEDED" } };
      throw error;
    }
  }

  async function need<T>(result: VfsResult<T>): Promise<T> {
    const settled = await result;
    if (!settled.ok) throw new InvestigationFailure(settled.error.code);
    return settled.value;
  }

  async function needFile(fileId: string): Promise<VirtualFile> {
    const entry = await need(vfs.get(fileId));
    if (entry.kind !== "file") throw new InvestigationFailure("WRONG_KIND");
    return entry;
  }

  // From here to `return`, everything runs inside a transaction started by `transact`.

  async function needProgress(caseId: string): Promise<CaseProgress> {
    const progress = await openProgress(db, clock, caseId);
    if (typeof progress === "string") throw new InvestigationFailure(progress);
    return progress;
  }

  const evidenceOf = (caseId: string, itemId: string) =>
    db.evidence.where("[caseId+source.itemId]").equals([caseId, itemId]).first();

  async function addEvidence(
    progress: CaseProgress,
    source: EvidenceItem["source"],
    title: string,
    sha256?: string,
  ): Promise<EvidenceItem> {
    progress.lastEvidenceNumber += 1;
    await record(db, progress, source.itemId, "collected");
    const evidence: EvidenceItem = {
      id: crypto.randomUUID(),
      caseId: progress.caseId,
      number: progress.lastEvidenceNumber,
      source,
      ...(sha256 !== undefined && { sha256 }),
      title,
      description: "",
      tags: [],
      findings: [],
      sequence: progress.lastSequence,
      investigationMs: progress.investigationMs,
    };
    await db.evidence.add(evidence);
    return evidence;
  }

  async function collectInside(
    { caseId, itemId, isModified }: Identity,
    hash: string,
  ): Promise<Collected> {
    const progress = await needProgress(caseId);
    const existing = await evidenceOf(caseId, itemId);
    if (existing) return { evidence: existing, isNew: false, isModified };

    const chain = await chainOf(db, caseId, itemId);
    const device = await deviceOf(db, caseId, chain[0]?.itemId ?? "");
    if (!device) throw new InvestigationFailure("NO_ORIGIN");
    const source = { kind: "file" as const, itemId, deviceId: device.id };
    const evidence = await addEvidence(progress, source, chain.at(-1)?.name ?? "", hash);
    await record(db, progress, itemId, "hashed");
    await react(db, progress);
    return { evidence, isNew: true, isModified };
  }

  async function collectMessageInside(caseId: string, itemId: string): Promise<Collected> {
    const progress = await needProgress(caseId);
    const existing = await evidenceOf(caseId, itemId);
    if (existing) return { evidence: existing, isNew: false, isModified: false };
    const stored = await db.cases.get(caseId);
    const found = stored && findRecord(stored, itemId);
    const isReceived =
      found &&
      (progress.revealedDeviceIds.includes(found.deviceId) || progress.openedIds.includes(itemId));
    if (!found || !isReceived) {
      throw new InvestigationFailure("NO_ORIGIN");
    }
    const { kind, deviceId, title } = found;
    const evidence = await addEvidence(progress, { kind, itemId, deviceId }, title);
    await react(db, progress);
    return { evidence, isNew: true, isModified: false };
  }

  /** Changes evidence only while its case is still open. */
  async function change(evidenceId: string, work: (evidence: EvidenceItem) => Promise<void>) {
    await transact("rw", async () => {
      const evidence = await db.evidence.get(evidenceId);
      if (!evidence) return;
      if (typeof (await openProgress(db, clock, evidence.caseId)) === "string") return;
      await work(evidence);
    });
  }

  async function saveDerived(
    progress: CaseProgress | null,
    parentId: string,
    name: string,
    bytes: Uint8Array,
    derived: NewDerived | null,
  ): Promise<VirtualFile> {
    const file = await need(vfs.createFile(parentId, name, bytes, derived?.origin));
    if (derived) {
      const { item } = derived;
      await db.derived.put({ ...item, name });
      const action = item.method === "extract" ? "extracted" : "decrypted";
      if (progress) await record(db, progress, item.itemId, action);
    }
    return file;
  }

  async function progressIfOpen(identity: Identity | null): Promise<CaseProgress | null> {
    if (!identity) return null;
    const progress = await openProgress(db, clock, identity.caseId);
    return typeof progress === "string" ? null : progress;
  }

  /** Beside the file or, if its volume is read-only, in the case folder. */
  async function outputDirectory(file: VirtualFile): Promise<string> {
    const volume = await db.volumes.get(file.volumeId);
    if (volume?.caseId !== undefined) return `${CASE_FOLDER_PREFIX}${volume.caseId}`;
    if (file.parentId === null) throw new InvestigationFailure("NOT_FOUND");
    return file.parentId;
  }

  async function freeNameIn(directoryId: string, name: string): Promise<string> {
    const siblings = await childrenOf(db, directoryId);
    return freeName(name, new Set(siblings.map((entry) => entry.name)));
  }

  async function describe(
    identity: Identity | null,
    method: DerivedItem["method"],
    innerPath = "",
  ): Promise<NewDerived | null> {
    // What comes out of a changed copy is not what the device holds.
    if (!identity || identity.isModified) return null;
    const { caseId, itemId: parentItemId } = identity;
    const itemId = await derivedItemId(parentItemId, method, innerPath);
    return {
      item: { caseId, itemId, parentItemId, method, innerPath },
      origin: {
        itemId: storedId(caseId, itemId),
        parentItemId: storedId(caseId, parentItemId),
        method,
        innerPath,
      },
    };
  }

  async function saveFindingInside(evidence: EvidenceItem, finding: Finding): Promise<void> {
    const isKnown = evidence.findings.some(
      ({ tool, label, value }) =>
        tool === finding.tool && label === finding.label && value === finding.value,
    );
    if (isKnown) return;
    evidence.findings.push(finding);
    await db.evidence.put(evidence);
  }

  async function prepareCollect(fileId: string) {
    const file = await needFile(fileId);
    const identity = identify(file);
    if (!identity) throw new InvestigationFailure("NO_ORIGIN");
    const original = await db.blobs.get(identity.originalBlobId);
    if (!original) throw new InvestigationFailure("NOT_FOUND");
    // Before the transaction: IndexedDB would close it while the hash runs.
    return { identity, hash: await sha256(original.bytes) };
  }

  return {
    collect: (fileId) =>
      attempt(async () => {
        const { identity, hash } = await prepareCollect(fileId);
        return transact("rw", () => collectInside(identity, hash));
      }),

    collectMessage: (caseId, itemId) =>
      attempt(() => transact("rw", () => collectMessageInside(caseId, itemId))),

    addFinding: (fileId, finding) =>
      attempt(async () => {
        const { identity, hash } = await prepareCollect(fileId);
        return transact("rw", async () => {
          const collected = await collectInside(identity, hash);
          await saveFindingInside(collected.evidence, finding);
          return collected;
        });
      }),

    addCrop: (fileId, image, note) =>
      attempt(async () => {
        const { identity, hash } = await prepareCollect(fileId);
        return transact("rw", async () => {
          const collected = await collectInside(identity, hash);
          const { evidence } = collected;
          const crops: Crop[] = evidence.crops ?? [];
          if (crops.some((crop) => crop.image === image)) return collected;
          const label = `Recorte ${String(crops.length + 1)}${note === undefined ? "" : `, ${note}`}`;
          evidence.crops = [...crops, { label, image }];
          await db.evidence.put(evidence);
          return collected;
        });
      }),

    addFindingTo: (evidenceId, finding) =>
      attempt(() =>
        transact("rw", async () => {
          const evidence = await db.evidence.get(evidenceId);
          if (!evidence) throw new InvestigationFailure("NOT_FOUND");
          await needProgress(evidence.caseId);
          await saveFindingInside(evidence, finding);
          return { evidence, isNew: false, isModified: false };
        }),
      ),

    removeFinding: (evidenceId, index) =>
      change(evidenceId, async (evidence) => {
        evidence.findings.splice(index, 1);
        await db.evidence.put(evidence);
      }),

    annotate: (evidenceId, changes) =>
      change(evidenceId, async (evidence) => {
        await db.evidence.put({ ...evidence, ...changes });
      }),

    remove: (evidenceId) =>
      change(evidenceId, async ({ caseId }) => {
        await db.evidence.delete(evidenceId);
        await db.answers
          .where("caseId")
          .equals(caseId)
          .modify((answer) => {
            answer.evidenceIds = answer.evidenceIds.filter((id) => id !== evidenceId);
          });
      }),

    list: (caseId) => db.evidence.where("caseId").equals(caseId).sortBy("number"),

    notes: () =>
      transact("r", async () => {
        const activeId = (await db.settings.get("activeCaseId"))?.value;
        const root = await db.entries.get(WORKSTATION.rootId);
        const folder =
          activeId === undefined ? undefined : await db.entries.get(`${CASE_FOLDER_PREFIX}${activeId}`);
        const entries = root ? await withDescendants(db, root, { isInUse: true }) : [];
        const ofCase = new Set(
          folder ? (await withDescendants(db, folder)).map(({ id }) => id) : [],
        );
        const files = entries
          .flatMap((entry) => (entry.kind === "file" && !entry.origin ? [entry] : []))
          .filter(({ name }) => ["txt", "md"].includes(extensionOf(name)))
          .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
        const blobs = await db.blobs.bulkGet(files.map(({ blobId }) => blobId));
        return files.map((file, index) => ({
          ...file,
          title: titleOf(blobs[index]?.bytes),
          isOfCase: ofCase.has(file.id),
        }));
      }),

    custody: (evidenceId) =>
      transact("r", async () => {
        const evidence = await db.evidence.get(evidenceId);
        return evidence ? custodyOf(db, evidence) : null;
      }),

    analyzed: (fileId, tool) =>
      transact("rw", async () => {
        const entry = await db.entries.get(fileId);
        const identity = entry?.kind === "file" ? identify(entry) : null;
        // Analyzing a changed copy says nothing about the original.
        if (!identity || identity.isModified) return;
        const { caseId, itemId } = identity;
        const progress = await progressIfOpen(identity);
        const done = await db.actions
          .where("[caseId+itemId]")
          .equals([caseId, itemId])
          .filter((line) => line.action === "analyzed" && line.tool === tool)
          .count();
        if (!progress || done > 0) return;
        await record(db, progress, itemId, "analyzed", tool);
        await react(db, progress);
      }),

    opened: (fileId) =>
      transact("rw", async () => {
        const entry = await db.entries.get(fileId);
        const identity = entry?.kind === "file" ? identify(entry) : null;
        if (!identity || identity.isModified) return;
        const progress = await progressIfOpen(identity);
        if (!progress || progress.openedIds.includes(identity.itemId)) return;
        progress.openedIds.push(identity.itemId);
        await react(db, progress);
      }),

    openedMessages: (caseId, itemIds) =>
      transact("rw", async () => {
        const progress = await openProgress(db, clock, caseId);
        if (typeof progress === "string") return;
        const news = itemIds.filter((id) => !progress.openedIds.includes(id));
        if (news.length === 0) return;
        progress.openedIds.push(...news);
        await react(db, progress);
      }),

    copy: (entryId, directoryId, name) =>
      attempt(() =>
        transact("rw", async () => {
          const copied = await need(vfs.copy(entryId, directoryId, name));
          const source = await need(vfs.get(entryId));
          const caseId = (await db.volumes.get(source.volumeId))?.caseId;
          if (caseId === undefined) return copied;
          for (const entry of await withDescendants(db, source)) {
            const identity = entry.kind === "file" ? identify(entry) : null;
            const progress = await progressIfOpen(identity);
            if (identity && progress) await record(db, progress, identity.itemId, "copied");
          }
          return copied;
        }),
      ),

    extract: (fileId) =>
      attempt(async () => {
        const file = await needFile(fileId);
        const archive = extractZip(await need(vfs.read(fileId)));
        if (!archive.ok) throw new InvestigationFailure(archive.error);
        const identity = identify(file);
        const items: { path: string; bytes: Uint8Array; derived: NewDerived | null }[] = [];
        for (const { path, bytes } of archive.value) {
          items.push({ path, bytes, derived: await describe(identity, "extract", path) });
        }
        return transact("rw", async () => {
          const parentId = await outputDirectory(file);
          const stem = file.name.replace(/(?<=.)\.[^.]*$/, "");
          const root = await need(
            vfs.createDirectory(parentId, await freeNameIn(parentId, stem)),
          );
          const directories = new Map([["", root.id]]);
          const directoryFor = async (path: string): Promise<string> => {
            const known = directories.get(path);
            if (known !== undefined) return known;
            const cut = path.lastIndexOf("/");
            const above = await directoryFor(path.slice(0, Math.max(cut, 0)));
            const { id } = await need(vfs.createDirectory(above, path.slice(cut + 1)));
            directories.set(path, id);
            return id;
          };
          const progress = await progressIfOpen(identity);
          for (const { path, bytes, derived } of items) {
            const cut = path.lastIndexOf("/");
            const directoryId = await directoryFor(path.slice(0, Math.max(cut, 0)));
            await saveDerived(progress, directoryId, path.slice(cut + 1), bytes, derived);
          }
          return root;
        });
      }),

    recover: (caseId, itemId, order) =>
      attempt(async () => {
        const stored = await db.cases.get(caseId);
        const deleted = stored?.content.deleted?.find(({ id }) => id === itemId);
        if (!deleted) throw new InvestigationFailure("NOT_FOUND");
        const bytes = joinPieces(deleted, order);
        const isRight = bytes && (await sha256(bytes)) === deleted.sha256;
        return transact("rw", async () => {
          const progress = await needProgress(caseId);
          if (!progress.revealedDeviceIds.includes(deleted.deviceId)) {
            throw new InvestigationFailure("NO_ORIGIN");
          }
          if (!isRight) throw new InvestigationFailure("WRONG_ORDER");
          const folderId = `${CASE_FOLDER_PREFIX}${caseId}`;
          const name = await freeNameIn(folderId, deleted.name);
          const origin = { itemId: storedId(caseId, itemId), method: "recover" as const };
          const file = await need(vfs.createFile(folderId, name, bytes, origin));
          await record(db, progress, itemId, "recovered");
          return file;
        });
      }),

    unlock: (fileId, password) =>
      attempt(async () => {
        const file = await needFile(fileId);
        const bytes = await need(vfs.read(fileId));
        const lockId = readLock(bytes)?.header.lockId;
        if (lockId === undefined) throw new InvestigationFailure("NOT_PROTECTED");
        const content = await openLock(bytes, password);
        if (!content) throw new InvestigationFailure("WRONG_PASSWORD");
        const identity = identify(file);
        const derived = await describe(identity, "decrypt");
        return transact("rw", async () => {
          const progress = await progressIfOpen(identity);
          const directoryId = await outputDirectory(file);
          const name = await freeNameIn(directoryId, content.name);
          const opened = await saveDerived(progress, directoryId, name, content.bytes, derived);
          // The item keeps its own name even if the file needed a numbered one.
          if (derived) await db.derived.put({ ...derived.item, name: content.name });
          if (progress) {
            await db.passwords.put({ caseId: progress.caseId, text: password });
            if (derived) progress.unlockedIds.push(lockId);
            await react(db, progress);
          }
          return opened;
        });
      }),

    passwords: async (caseId) =>
      (await db.passwords.where("caseId").equals(caseId).toArray()).map(({ text }) => text),

    addPassword: (caseId, text) =>
      transact("rw", async () => {
        if (await db.progress.get(caseId)) await db.passwords.put({ caseId, text });
      }),

    removePassword: async (caseId, text) => {
      await db.passwords.delete([caseId, text]);
    },

    saveTime: () =>
      transact("rw", async () => {
        const activeId = (await db.settings.get("activeCaseId"))?.value;
        if (activeId === undefined || typeof (await openProgress(db, clock, activeId)) === "string") {
          // Time without an open case belongs to no investigation.
          clock.take();
        }
      }),
  };
}
