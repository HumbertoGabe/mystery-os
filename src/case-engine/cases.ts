import { react } from "../services/evidence/log.ts";
import { freeName, normalizeName } from "../services/vfs/names.ts";
import {
  blobIdsOf,
  childrenOf,
  dropUnusedBlobs,
  isQuotaError,
  removeEntries,
  withDescendants,
} from "../services/vfs/tree.ts";
import type { FileOrigin, Result, VirtualEntry, Volume } from "../services/vfs/types.ts";
import {
  CASE_FOLDER_PREFIX,
  newProgress,
  WORKSTATION,
  type CaseProgress,
  type MysteryDatabase,
  type Notice,
  type StoredCase,
} from "../storage/database.ts";
import { DERIVED_ID, splitStoredId, storedId } from "./ids.ts";
import { readPackage, type PackageErrorCode } from "./package.ts";
import { visibleInterviews } from "./interviews.ts";
import { statementsOf } from "./places.ts";
import { visibleRequests } from "./requests.ts";
import { visibleTables } from "./tables.ts";
import { visibleSheets } from "./sheets.ts";
import type { Briefing, CasePackage, Device, DeviceProfile, Person } from "./schemas.ts";

export type CaseErrorCode =
  | PackageErrorCode
  | "ALREADY_INSTALLED"
  | "RESET_REQUIRED"
  | "QUOTA_EXCEEDED";
export type CaseError = { code: CaseErrorCode; detail: string };

export type CaseSummary = {
  id: string;
  title: string;
  summary: string;
  version: string;
  estimatedMinutes: number;
  difficulty: 1 | 2 | 3;
  status: "new" | CaseProgress["status"];
  isActive: boolean;
  /** Kinds of the devices already received. Empty in a new case, which must not give them away. */
  deviceKinds: Device["kind"][];
};

export type CaseDevice = Pick<Device, "id" | "name" | "kind" | "timeZone"> & {
  /** Missing in cases from before it existed. */
  profile?: DeviceProfile;
  /** The picture of the profile, as a file of the file system. */
  wallpaper?: { fileId: string; name: string };
  rootIds: string[];
  /** Arrived during the case, and not looked at yet. */
  isNew: boolean;
};

export type CaseDetails = CaseSummary & {
  briefing: Briefing;
  people: Person[];
  /** Only the devices the player already received. */
  devices: CaseDevice[];
  /** What the case has for the player now, beyond files and messages. */
  features: Feature[];
  /** Revealed during the case, and not looked at yet. */
  newQuestionIds: string[];
  folderId: string;
  investigationMs: number;
  /** What the case told the player, oldest first. */
  notices: Notice[];
};

/** Applications that not every case uses. */
export type Feature = "sheets" | "interviews" | "requests" | "web" | "archive" | "traces" | "deleted" | "map";

function featuresOf(stored: StoredCase, progress: CaseProgress): Feature[] {
  const tables = visibleTables(stored, progress);
  const found: Record<Feature, unknown[]> = {
    deleted: (stored.content.deleted ?? []).filter(({ deviceId }) =>
      progress.revealedDeviceIds.includes(deviceId),
    ),
    map: stored.content.map ? [stored.content.map] : [],
    archive: tables.filter(({ deviceId }) => deviceId === undefined),
    traces: tables.filter(({ deviceId }) => deviceId !== undefined),
    sheets: visibleSheets(stored, progress),
    interviews: visibleInterviews(stored, progress),
    requests: visibleRequests(stored, progress),
    web: stored.content.pages ?? [],
  };
  return (Object.keys(found) as Feature[]).filter((feature) => found[feature].length > 0);
}

export const caseFolderId = (caseId: string) => `${CASE_FOLDER_PREFIX}${caseId}`;

export interface Cases {
  /** Resolves to the case ID. Reads and checks everything before storing anything. */
  importPackage(
    data: Uint8Array,
    options?: { allowsReset?: boolean; onlyIfNewer?: boolean },
  ): Promise<Result<string, CaseError>>;
  list(): Promise<CaseSummary[]>;
  get(caseId: string): Promise<CaseDetails | null>;
  active(): Promise<CaseDetails | null>;
  /** Starts or resumes. Only the devices of the open case are mounted. */
  open(caseId: string): Promise<void>;
  /** Shows only what is of the open case. Every change of case does it too. Call once at startup. */
  mount(): Promise<void>;
  /** Devices and questions that the player looked at. */
  markSeen(caseId: string, ids: string[]): Promise<void>;
  markBriefingRead(caseId: string): Promise<void>;
  /** Back to the state right after importing. */
  reset(caseId: string): Promise<void>;
  /** Uninstalls the case. Like a reset, it keeps the delivered reports. */
  remove(caseId: string): Promise<void>;
}

type Prepared = {
  stored: StoredCase;
  volumes: Volume[];
  entries: VirtualEntry[];
  blobs: { id: string; bytes: Uint8Array }[];
};

function prepare({ manifest, content, blobs }: CasePackage): Prepared {
  const caseId = manifest.id;
  // Working copies share bytes with the device. A new batch per import keeps an update from
  // changing the bytes under a copy made from the previous version.
  const batch = crypto.randomUUID();
  const blobKey = (id: string) => storedId(caseId, `${batch}:${id}`);
  const { volumes, entries, ...rest } = content;
  return {
    stored: { id: caseId, manifest, content: rest },
    volumes: volumes.map((volume) => {
      const device = content.devices.find(({ volumeIds }) => volumeIds.includes(volume.id));
      return {
        id: storedId(caseId, volume.id),
        name: volume.name,
        access: "read",
        rootId: storedId(caseId, volume.rootId),
        isMounted: false,
        caseId,
        ...(device && { timeZone: device.timeZone }),
      };
    }),
    entries: entries.map((entry) => ({
      ...entry,
      id: storedId(caseId, entry.id),
      volumeId: storedId(caseId, entry.volumeId),
      parentId: entry.parentId === null ? null : storedId(caseId, entry.parentId),
      ...(entry.kind === "file" && { blobId: blobKey(entry.blobId) }),
    })),
    blobs: [...blobs].map(([id, bytes]) => ({ id: blobKey(id), bytes })),
  };
}

const compareVersions = (a: StoredCase, b: StoredCase) =>
  a.manifest.version === b.manifest.version
    ? 0
    : a.manifest.version.localeCompare(b.manifest.version, "en", { numeric: true }) || 1;

class CaseFailure extends Error {
  readonly code: CaseErrorCode;

  constructor(code: CaseErrorCode) {
    super(code);
    this.code = code;
  }
}

/** Only what the player received in the open case. Runs inside the caller's transaction. */
export async function mountDevices(db: MysteryDatabase): Promise<void> {
  const activeId = (await db.settings.get("activeCaseId"))?.value;
  const active = activeId === undefined ? undefined : await db.cases.get(activeId);
  const progress = active && (await db.progress.get(active.id));
  const mounted = new Set(
    active?.content.devices
      .filter(({ id }) => progress?.revealedDeviceIds.includes(id))
      .flatMap(({ volumeIds }) => volumeIds.map((id) => storedId(active.id, id))),
  );
  await db.volumes.toCollection().modify((volume) => {
    if (volume.caseId !== undefined) volume.isMounted = mounted.has(volume.id);
  });
  // The folders of the other cases stay where they are, out of sight.
  await db.entries
    .where("id")
    .startsWith(CASE_FOLDER_PREFIX)
    .modify((folder) => {
      folder.isHidden = active !== undefined && folder.id !== caseFolderId(active.id);
    });
}

export function createCases(db: MysteryDatabase): Cases {
  // The callbacks are declared async on purpose: see workspace.ts of the file system.
  const run = <T>(mode: "r" | "rw", work: () => Promise<T>): Promise<T> =>
    db.transaction(mode, db.tables, async () => work());

  // Everything until `return` runs inside a transaction started by `run`.

  /** Keeps what explains copies that the player moved out of the case folder. */
  async function forgetDerivedItems(caseId: string): Promise<void> {
    const rows = await db.derived.where("caseId").equals(caseId).toArray();
    const parentOf = new Map(rows.map(({ itemId, parentItemId }) => [itemId, parentItemId]));
    const kept = new Set<string>();
    for (const origin of await originsOf(caseId)) {
      let itemId = splitStoredId(origin.itemId)?.itemId;
      while (itemId !== undefined && parentOf.has(itemId) && !kept.has(itemId)) {
        kept.add(itemId);
        itemId = parentOf.get(itemId);
      }
    }
    const gone = rows.filter(({ itemId }) => !kept.has(itemId));
    await db.derived.bulkDelete(gone.map(({ itemId }) => [caseId, itemId]));
  }

  async function originsOf(caseId: string): Promise<FileOrigin[]> {
    const files = await db.entries
      .filter((entry) => entry.kind === "file" && entry.origin !== undefined)
      .toArray();
    const origins = files.flatMap((entry) =>
      entry.kind === "file" && entry.origin ? [entry.origin] : [],
    );
    return origins.filter(({ itemId }) => splitStoredId(itemId)?.caseId === caseId);
  }

  async function removeProgress(caseId: string): Promise<void> {
    const folder = await db.entries.get(caseFolderId(caseId));
    if (folder) {
      const inside = await withDescendants(db, folder);
      const folderIds = new Set(inside.map(({ id }) => id));
      // What was deleted from the case folder is still in the trash.
      for (const record of await db.trash.toArray()) {
        if (!folderIds.has(record.originalParentId)) continue;
        const entry = await db.entries.get(record.entryId);
        if (entry) inside.push(...(await withDescendants(db, entry)));
      }
      await removeEntries(db, inside);
    }
    await forgetDerivedItems(caseId);
    for (const table of [db.evidence, db.actions, db.passwords, db.answers]) {
      await table.where("caseId").equals(caseId).delete();
    }
    await db.progress.delete(caseId);
    if ((await db.settings.get("activeCaseId"))?.value === caseId) {
      await db.settings.delete("activeCaseId");
    }
  }

  async function keepsEveryReference(caseId: string, next: Prepared): Promise<boolean> {
    const progress = await db.progress.get(caseId);
    if (!progress) return true;
    const deviceIds = new Set(next.stored.content.devices.map(({ id }) => id));
    if (progress.revealedDeviceIds.some((id) => !deviceIds.has(id))) return false;
    const { mail, conversations, report, sheets, interviews = [] } = next.stored.content;
    const keepsInterviews = Object.entries(progress.interviews ?? {}).every(([id, steps]) => {
      const interview = interviews.find((one) => one.id === id);
      if (!interview) return false;
      const statementIds = statementsOf(interview).map((one) => one.id);
      return steps.every((step) => {
        if (step.type === "returned") return true;
        if (step.type === "asked") return interview.topics.some((one) => one.id === step.topicId);
        const { statementId, confrontationId } = step;
        return (
          statementIds.includes(statementId) &&
          (confrontationId === undefined ||
            interview.confrontations.some((one) => one.id === confrontationId))
        );
      });
    });
    if (!keepsInterviews) return false;
    const requestIds = new Set(next.stored.content.requests?.map(({ id }) => id));
    if (Object.keys(progress.requests ?? {}).some((id) => !requestIds.has(id))) return false;
    const optionIds = (sheets?.lists ?? []).map(({ options }) => options.map(({ id }) => id));
    const sheetIds = new Set(sheets?.sheets.map(({ id }) => id));
    const keepsSheets = Object.entries(progress.sheetChoices ?? {}).every(
      ([id, choices]) =>
        sheetIds.has(id) &&
        choices.every((choice, index) => choice === null || optionIds[index]?.includes(choice)),
    );
    if (!keepsSheets) return false;
    const questionIds = new Set(
      [...report.questions, ...(report.decisions ?? [])].map(({ id }) => id),
    );
    const answers = await db.answers.where("caseId").equals(caseId).toArray();
    const usedQuestions = [
      ...progress.revealedQuestionIds,
      ...answers.map(({ questionId }) => questionId),
    ];
    if (usedQuestions.some((id) => !questionIds.has(id))) return false;

    const itemIds = new Set([
      ...next.entries.map(({ id }) => splitStoredId(id)?.itemId),
      ...mail.map(({ id }) => id),
      ...conversations.flatMap(({ messages }) => messages.map(({ id }) => id)),
      ...interviews.flatMap(statementsOf).map(({ id }) => id),
      ...(next.stored.content.pages ?? []).map(({ id }) => id),
      ...(next.stored.content.deleted ?? []).map(({ id }) => id),
      ...(next.stored.content.tables ?? []).flatMap(({ rows }) => rows.map(({ id }) => id)),
    ]);
    const origins = await originsOf(caseId);
    const used = [
      ...origins.map(({ itemId }) => splitStoredId(itemId)?.itemId),
      ...(await db.actions.where("caseId").equals(caseId).toArray()).map(({ itemId }) => itemId),
      ...(await db.derived.where("caseId").equals(caseId).toArray()).map(
        ({ parentItemId }) => parentItemId,
      ),
    ];
    // Derived items are covered by the parents recorded above.
    return used.every((id) => id === undefined || DERIVED_ID.test(id) || itemIds.has(id));
  }

  async function removeDevices(caseId: string): Promise<void> {
    const volumes = await db.volumes.where("caseId").equals(caseId).toArray();
    const volumeIds = volumes.map(({ id }) => id);
    const entries = await db.entries.where("volumeId").anyOf(volumeIds).toArray();
    await db.entries.bulkDelete(entries.map(({ id }) => id));
    await dropUnusedBlobs(db, blobIdsOf(entries));
    await db.volumes.bulkDelete(volumeIds);
  }

  async function summarize({ id, manifest, content }: StoredCase): Promise<CaseSummary> {
    const progress = await db.progress.get(id);
    const { title, summary, version, estimatedMinutes, difficulty } = manifest;
    return {
      id,
      title,
      summary,
      version,
      estimatedMinutes,
      difficulty,
      status: progress?.status ?? "new",
      isActive: (await db.settings.get("activeCaseId"))?.value === id,
      deviceKinds: content.devices
        .filter((device) => progress?.revealedDeviceIds.includes(device.id))
        .map(({ kind }) => kind),
    };
  }

  async function describe(caseId: string): Promise<CaseDetails | null> {
    const stored = await db.cases.get(caseId);
    if (!stored) return null;
    const progress = await db.progress.get(caseId);
    const revealed = progress?.revealedDeviceIds ?? [];
    const unseen = progress?.unseenIds ?? [];
    const devices: CaseDevice[] = [];
    for (const { id, name, kind, timeZone, volumeIds, profile } of stored.content.devices) {
      if (!revealed.includes(id)) continue;
      const volumes = await db.volumes.bulkGet(volumeIds.map((one) => storedId(caseId, one)));
      const picture =
        profile?.wallpaper === undefined
          ? undefined
          : await db.entries.get(storedId(caseId, profile.wallpaper));
      devices.push({
        id,
        name,
        kind,
        timeZone,
        ...(profile && { profile }),
        ...(picture && { wallpaper: { fileId: picture.id, name: picture.name } }),
        rootIds: volumes.flatMap((one) => (one ? [one.rootId] : [])),
        isNew: unseen.includes(id),
      });
    }
    return {
      ...(await summarize(stored)),
      briefing: stored.content.briefing,
      people: stored.content.people,
      devices,
      features: progress ? featuresOf(stored, progress) : [],
      newQuestionIds: (progress?.revealedQuestionIds ?? []).filter((id) => unseen.includes(id)),
      folderId: caseFolderId(caseId),
      investigationMs: progress?.investigationMs ?? 0,
      notices: progress?.notices ?? [],
    };
  }

  return {
    async importPackage(data, { allowsReset = false, onlyIfNewer = false } = {}) {
      const opened = await readPackage(data);
      if (!opened.ok) return opened;
      const next = prepare(opened.value);
      const caseId = next.stored.id;
      try {
        await run("rw", async () => {
          const installed = await db.cases.get(caseId);
          const order = installed && compareVersions(next.stored, installed);
          if (order === 0 || (onlyIfNewer && order !== undefined && order < 0)) {
            throw new CaseFailure("ALREADY_INSTALLED");
          }
          // A restored backup may have progress in a case that is not installed.
          if (!(await keepsEveryReference(caseId, next))) {
            if (!allowsReset) throw new CaseFailure("RESET_REQUIRED");
            await removeProgress(caseId);
          }
          if (installed) await removeDevices(caseId);
          await db.cases.put(next.stored);
          await db.volumes.bulkAdd(next.volumes);
          await db.entries.bulkAdd(next.entries);
          await db.blobs.bulkAdd(next.blobs);
          await mountDevices(db);
        });
      } catch (error) {
        if (error instanceof CaseFailure) {
          return { ok: false, error: { code: error.code, detail: caseId } };
        }
        if (isQuotaError(error)) {
          return { ok: false, error: { code: "QUOTA_EXCEEDED", detail: caseId } };
        }
        throw error;
      }
      return { ok: true, value: caseId };
    },

    list: () =>
      run("r", async () => {
        const summaries: CaseSummary[] = [];
        for (const stored of await db.cases.toArray()) summaries.push(await summarize(stored));
        return summaries;
      }),

    get: (caseId) => run("r", () => describe(caseId)),

    active: () =>
      run("r", async () => {
        const activeId = (await db.settings.get("activeCaseId"))?.value;
        return activeId === undefined ? null : describe(activeId);
      }),

    open: (caseId) =>
      run("rw", async () => {
        const stored = await db.cases.get(caseId);
        if (!stored) return;
        if (!(await db.progress.get(caseId))) {
          const initial = stored.content.devices.filter(({ isInitial }) => isInitial);
          const progress: CaseProgress = {
            caseId,
            status: "active",
            revealedDeviceIds: initial.map(({ id }) => id),
            ...structuredClone(newProgress),
          };
          await db.progress.add(progress);
          // A case may have something to say from the start.
          await react(db, progress);
          const siblings = await childrenOf(db, WORKSTATION.casesId);
          const createdAt = new Date().toISOString();
          await db.entries.add({
            id: caseFolderId(caseId),
            volumeId: WORKSTATION.volumeId,
            parentId: WORKSTATION.casesId,
            // A title may hold characters that a folder name cannot.
            name: freeName(
              normalizeName(stored.manifest.title.replaceAll("/", "-")) ?? caseId,
              new Set(siblings.map(({ name }) => name)),
            ),
            kind: "directory",
            createdAt,
            modifiedAt: createdAt,
            isHidden: false,
          });
        }
        await db.settings.put({ key: "activeCaseId", value: caseId });
        await mountDevices(db);
      }),

    mount: () => run("rw", () => mountDevices(db)),

    markSeen: (caseId, ids) =>
      run("rw", async () => {
        const progress = await db.progress.get(caseId);
        const unseenIds = progress?.unseenIds?.filter((id) => !ids.includes(id));
        // Every write wakes the screens that follow the progress.
        if (!progress || unseenIds?.length === progress.unseenIds?.length) return;
        await db.progress.put({ ...progress, unseenIds: unseenIds ?? [] });
      }),

    markBriefingRead: (caseId) =>
      run("rw", async () => {
        const progress = await db.progress.get(caseId);
        if (progress && !progress.hasReadBriefing) {
          await db.progress.update(caseId, { hasReadBriefing: true });
        }
      }),

    reset: (caseId) =>
      run("rw", async () => {
        await removeProgress(caseId);
        await mountDevices(db);
      }),

    remove: (caseId) =>
      run("rw", async () => {
        await removeProgress(caseId);
        await removeDevices(caseId);
        await db.cases.delete(caseId);
        await mountDevices(db);
      }),
  };
}
