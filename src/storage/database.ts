import Dexie, { type Table, type Transaction } from "dexie";
import type { CaseContent, Manifest } from "../case-engine/schemas.ts";
import type { GivenHint } from "../case-engine/hints.ts";
import type { Board } from "../services/board/board.ts";
import type { ClosedReport, StoredAnswer } from "../case-engine/report-types.ts";
import type {
  DerivedItem,
  EvidenceItem,
  KnownPassword,
  LoggedAction,
} from "../services/evidence/types.ts";
import { freeName } from "../services/vfs/names.ts";
import type { StoredBlob, TrashRecord, VirtualEntry, Volume } from "../services/vfs/types.ts";

/** Fixed IDs, so windows and shortcuts can point to these folders. */
export const WORKSTATION = {
  volumeId: "workstation",
  rootId: "ws-root",
  desktopId: "ws-desktop",
  documentsId: "ws-documents",
  casesId: "ws-cases",
} as const;

/** The folder of each case has a fixed ID too: this prefix plus the case ID. */
export const CASE_FOLDER_PREFIX = "case-folder:";

/** Files of the devices are not here: they become volumes and entries. */
export type StoredCase = {
  id: string;
  manifest: Manifest;
  content: Omit<CaseContent, "volumes" | "entries">;
};

/** Where the player marked the map, in meters. */
export type MapPin = { id: string; x: number; y: number; label: string };

export type CaseProgress = {
  caseId: string;
  status: "active" | "closed";
  revealedDeviceIds: string[];
  /** Only the ones that started hidden. */
  revealedQuestionIds: string[];
  investigationMs: number;
  lastSequence: number;
  lastEvidenceNumber: number;
  firedRuleIds: string[];
  flags: Record<string, boolean>;
  /** What rules may ask about and the custody log does not hold. */
  openedIds: string[];
  unlockedIds: string[];
  /** What the case told the player, oldest first. */
  notices: Notice[];
  /** Messages delivered to the investigator, oldest first. */
  inboxIds: string[];
  /** Oldest first. */
  hintsGiven: GivenHint[];
  /** Deliveries of the report that were not confirmed. Missing means none. */
  failedAttempts?: number;
  /** Devices and questions that arrived and the player has not looked at. Missing means none. */
  unseenIds?: string[];
  /** The player reached the end of the summary. Missing means not yet. */
  hasReadBriefing?: boolean;
  /** Contents whose mini-game was solved. Missing means none. */
  solvedGames?: string[];
  /** Missing means empty. */
  board?: Board;
  /** Pairs of items that the player ever marked on the board as a contradiction. */
  contradictions?: [string, string][];
  /** By sheet, one option for each list. Missing means that nothing was said. */
  sheetChoices?: Record<string, (string | null)[]>;
  confirmedSheetIds?: string[];
  /** Only the ones that started hidden. */
  revealedSheetIds?: string[];
  revealedInterviewIds?: string[];
  /** By person, everything that happened, in order. */
  interviews?: Record<string, InterviewStep[]>;
  mapPins?: MapPin[];
  /** By group of questions. Missing means never checked. */
  groupChecks?: Record<string, GroupCheck>;
  revealedTableIds?: string[];
  revealedRequestIds?: string[];
  /** By request, oldest first. */
  requests?: Record<string, RequestAttempt[]>;
};

export type GroupCheck = {
  /** Its answers no longer change. */
  isConfirmed: boolean;
  /** The answers of the last check, in the order of the questions. */
  answers: string[];
  /** What the evidence attached in any check was of, so that saving it again is not new. */
  itemIds: string[];
};

/** The evidence may be gone by now. */
export type RequestAttempt = { evidence: { number: number; title: string }[]; isGranted: boolean };

export type InterviewStep =
  | { type: "asked"; topicId: string }
  /** Without `confrontationId`, the proof said nothing. The evidence may be gone by now. */
  | { type: "shown"; statementId: string; number: number; title: string; confrontationId?: string }
  | { type: "returned" };

/** What a notice is about, so that a click can open it. */
export type NoticeTarget = { kind: "device" | "question" | "mail" | "sheet" | "interview" | "request" | "table"; id: string };

/** Missing `target`: it is about nothing in particular, or older than the targets. */
export type Notice = { title: string; body: string; target?: NoticeTarget };

const countersOfVersion3 = {
  revealedQuestionIds: [],
  investigationMs: 0,
  lastSequence: 0,
  lastEvidenceNumber: 0,
} satisfies Partial<CaseProgress>;

const reactionsOfVersion4 = {
  firedRuleIds: [],
  flags: {},
  openedIds: [],
  unlockedIds: [],
  notices: [],
} satisfies Partial<CaseProgress>;

const inboxOfVersion5 = { inboxIds: [] } satisfies Partial<CaseProgress>;

const hintsOfVersion6 = { hintsGiven: [] } satisfies Partial<CaseProgress>;

export const newProgress = {
  ...countersOfVersion3,
  ...reactionsOfVersion4,
  ...inboxOfVersion5,
  ...hintsOfVersion6,
};

/** `preferences` is JSON. */
export type Setting = { key: "activeCaseId" | "preferences"; value: string };

export type MysteryDatabase = Dexie & {
  volumes: Table<Volume, string>;
  entries: Table<VirtualEntry, string>;
  blobs: Table<StoredBlob, string>;
  trash: Table<TrashRecord, string>;
  cases: Table<StoredCase, string>;
  progress: Table<CaseProgress, string>;
  settings: Table<Setting, string>;
  evidence: Table<EvidenceItem, string>;
  actions: Table<LoggedAction, [string, number]>;
  derived: Table<DerivedItem, [string, string]>;
  passwords: Table<KnownPassword, [string, string]>;
  answers: Table<StoredAnswer, [string, string]>;
  /** Kept when a case is reset. */
  reports: Table<ClosedReport, string>;
};

const CASES_NAME = "Casos";

function folder(id: string, parentId: string | null, name: string): VirtualEntry {
  const createdAt = new Date().toISOString();
  return {
    id,
    volumeId: WORKSTATION.volumeId,
    parentId,
    name,
    kind: "directory",
    createdAt,
    modifiedAt: createdAt,
    isHidden: false,
  };
}

function createWorkstation(db: MysteryDatabase): void {
  const { volumeId, rootId, desktopId, documentsId, casesId } = WORKSTATION;
  void db.volumes.add({
    id: volumeId,
    name: "Estação de trabalho",
    access: "read-write",
    rootId,
    isMounted: true,
  });
  void db.entries.bulkAdd([
    folder(rootId, null, ""),
    folder(desktopId, rootId, "Área de trabalho"),
    folder(documentsId, rootId, "Documentos"),
    folder(casesId, rootId, CASES_NAME),
  ]);
}

async function addCases(transaction: Transaction): Promise<void> {
  const volumes = transaction.table<Volume, string>("volumes");
  const entries = transaction.table<VirtualEntry, string>("entries");
  await volumes.toCollection().modify({ isMounted: true });
  const siblings = await entries.where("parentId").equals(WORKSTATION.rootId).toArray();
  const holder = siblings.find(({ name }) => name === CASES_NAME);
  if (holder) {
    const taken = new Set(siblings.map(({ name }) => name));
    await entries.update(holder.id, { name: freeName(CASES_NAME, taken) });
  }
  await entries.add(folder(WORKSTATION.casesId, WORKSTATION.rootId, CASES_NAME));
}

/**
 * Never edit a version that was already released: add the next one, with an upgrade.
 * Older saves depend on every step being there.
 */
export function openDatabase(name = "mystery-os"): MysteryDatabase {
  const db = new Dexie(name) as MysteryDatabase;
  db.version(1).stores({
    volumes: "id",
    entries: "id, volumeId, parentId, &[parentId+name], blobId, origin.initialBlobId",
    blobs: "id",
    trash: "entryId",
  });
  db.version(2)
    .stores({ volumes: "id, caseId", cases: "id", progress: "caseId", settings: "key" })
    .upgrade(addCases);
  db.version(3)
    .stores({
      evidence: "id, caseId, &[caseId+source.itemId]",
      actions: "[caseId+sequence], caseId, [caseId+itemId]",
      derived: "[caseId+itemId], caseId",
      passwords: "[caseId+text], caseId",
      answers: "[caseId+questionId], caseId",
      reports: "id, caseId",
    })
    .upgrade(async (transaction) => {
      await transaction.table("progress").toCollection().modify(countersOfVersion3);
    });
  db.version(4)
    .stores({})
    .upgrade(async (transaction) => {
      await transaction.table("progress").toCollection().modify(reactionsOfVersion4);
    });
  db.version(5)
    .stores({})
    .upgrade(async (transaction) => {
      await transaction.table("progress").toCollection().modify(inboxOfVersion5);
    });
  db.version(6)
    .stores({})
    .upgrade(async (transaction) => {
      await transaction.table("progress").toCollection().modify(hintsOfVersion6);
    });
  db.on("populate", () => {
    createWorkstation(db);
  });
  return db;
}
