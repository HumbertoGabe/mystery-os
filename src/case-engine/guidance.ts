import { readPreferences } from "../services/settings/preferences.ts";
import type { VirtualEntry } from "../services/vfs/types.ts";
import type { CaseProgress, MysteryDatabase, StoredCase } from "../storage/database.ts";
import type { Hints, QuestionHints } from "./hints.ts";
import { splitStoredId, storedId } from "./ids.ts";

export type GuidedQuestion = QuestionHints & { id: string; text: string };

/** What the player has not opened yet in a device. Hidden items are not mentioned. */
export type UnopenedPlace = {
  id: string;
  name: string;
  files: number;
  mails: number;
  chats: number;
};

export type Guide = {
  /** "off" in the realistic mode, "none" in a case made without them. */
  hints: "ready" | "off" | "none";
  questions: GuidedQuestion[];
  places: UnopenedPlace[];
};

/** How much was done in a case, and when. The number means nothing by itself. */
export type Pace = { caseId: string; steps: number; investigationMs: number };
export type PaceState = { pace: Pace; hasOffered: boolean; isStalled: boolean };

/** Investigation time, which stops when the player leaves, without finding anything new. */
export const STALL_MS = 8 * 60_000;

/** Says once, for each time the player gets stuck, that help could be offered. */
export function followPace(before: PaceState | undefined, now: Pace): PaceState {
  if (!before || before.pace.caseId !== now.caseId || before.pace.steps !== now.steps) {
    return { pace: now, hasOffered: false, isStalled: false };
  }
  const isLate = now.investigationMs - before.pace.investigationMs >= STALL_MS;
  const isStalled = isLate && !before.hasOffered;
  return { pace: before.pace, hasOffered: before.hasOffered || isStalled, isStalled };
}

/** Where to go for someone who does not know what to ask. Never leads to an answer. */
export function suggestQuestion(questions: GuidedQuestion[]): string | null {
  const next = [1, 2].flatMap((level) => questions.find(({ nextLevel }) => nextLevel === level) ?? []);
  return next[0]?.id ?? null;
}

export interface Guidance {
  /** Null when the case is not being investigated. */
  get(caseId: string): Promise<Guide | null>;
  /** Items that were opened or examined in any way. */
  examined(caseId: string): Promise<string[]>;
  /** Null when there would be no hint to offer. */
  pace(caseId: string): Promise<Pace | null>;
}

export function createGuidance(db: MysteryDatabase, hints: Hints): Guidance {
  const read = <T>(work: () => Promise<T>): Promise<T> =>
    db.transaction("r", db.tables, async () => work());

  async function examinedIn(progress: CaseProgress): Promise<Set<string>> {
    const log = await db.actions.where("caseId").equals(progress.caseId).toArray();
    return new Set([...progress.openedIds, ...log.map(({ itemId }) => itemId)]);
  }

  async function filesInSight(caseId: string, volumeIds: string[]): Promise<string[]> {
    const ids = volumeIds.map((id) => storedId(caseId, id));
    const entries = await db.entries.where("volumeId").anyOf(ids).toArray();
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    const isInSight = (entry: VirtualEntry | undefined): boolean =>
      !entry || (!entry.isHidden && isInSight(byId.get(entry.parentId ?? "")));
    return entries.flatMap((entry) => {
      const itemId = splitStoredId(entry.id)?.itemId;
      return entry.kind === "file" && itemId !== undefined && isInSight(entry) ? [itemId] : [];
    });
  }

  async function placesOf(
    { id: caseId, content }: StoredCase,
    progress: CaseProgress,
  ): Promise<UnopenedPlace[]> {
    const examined = await examinedIn(progress);
    const isLeft = (id: string) => !examined.has(id);
    const places: UnopenedPlace[] = [];
    for (const { id, name, volumeIds } of content.devices) {
      if (!progress.revealedDeviceIds.includes(id)) continue;
      const files = (await filesInSight(caseId, volumeIds)).filter(isLeft).length;
      const mails = content.mail.filter((one) => one.deviceId === id && isLeft(one.id)).length;
      const chats = content.conversations.filter(
        ({ deviceId, messages }) => deviceId === id && messages.some((one) => isLeft(one.id)),
      ).length;
      places.push({ id, name, files, mails, chats });
    }
    return places;
  }

  return {
    get: (caseId) =>
      read(async () => {
        const stored = await db.cases.get(caseId);
        const progress = await db.progress.get(caseId);
        if (!stored || progress?.status !== "active") return null;
        const listed = await hints.list(caseId);
        const questions = stored.content.report.questions.flatMap(({ id, text }) => {
          const given = listed?.[id];
          return given ? [{ id, text, ...given }] : [];
        });
        const reason = stored.content.hints.length === 0 ? "none" : "off";
        return {
          hints: listed ? "ready" : reason,
          questions,
          places: await placesOf(stored, progress),
        };
      }),

    examined: (caseId) =>
      read(async () => {
        const progress = await db.progress.get(caseId);
        return progress ? [...(await examinedIn(progress))] : [];
      }),

    pace: (caseId) =>
      read(async () => {
        const stored = await db.cases.get(caseId);
        const progress = await db.progress.get(caseId);
        if (progress?.status !== "active" || !stored?.content.hints.length) return null;
        if ((await readPreferences(db)).difficulty === "realistic") return null;
        const answers = await db.answers.where("caseId").equals(caseId).count();
        const done = [
          progress.openedIds,
          progress.unlockedIds,
          progress.hintsGiven,
          progress.notices,
          progress.confirmedSheetIds ?? [],
        ];
        const steps =
          done.reduce((sum, { length }) => sum + length, 0) + progress.lastSequence + answers;
        return { caseId, steps, investigationMs: progress.investigationMs };
      }),
  };
}
