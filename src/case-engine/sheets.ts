import { toBase64, fromBase64 } from "../services/crypto/bytes.ts";
import { combineAnswers } from "../services/crypto/canonical.ts";
import { deriveBits } from "../services/crypto/kdf.ts";
import { openProgress, react, type TimeSource } from "../services/evidence/log.ts";
import type { CaseProgress, MysteryDatabase, StoredCase } from "../storage/database.ts";
import type { Sheet, SheetList } from "./schemas.ts";

/** The game confirms so many right sheets at once, so that trying every name does not work. */
export const SHEET_GROUP = 3;

/** How many must be right for the next confirmation. The last ones go together. */
export const groupSize = (unconfirmed: number): number =>
  unconfirmed < 2 * SHEET_GROUP ? unconfirmed : SHEET_GROUP;

export type VisibleSheet = Pick<Sheet, "id" | "title" | "itemId" | "focus"> & {
  /** One for each list, in order. Null while the player has not said. */
  choices: (string | null)[];
  isConfirmed: boolean;
  /** Arrived during the case, and not looked at yet. */
  isNew: boolean;
};
export type SheetsState = {
  lists: SheetList[];
  sheets: VisibleSheet[];
  confirmed: number;
  /** How many right ones the next confirmation needs. */
  nextGroup: number;
};

export interface Sheets {
  /** Null when the case has none or is not being played. Never tells what is right. */
  list(caseId: string): Promise<SheetsState | null>;
  /** Resolves to the IDs that this choice confirmed. A confirmed sheet no longer changes. */
  choose(
    caseId: string,
    sheetId: string,
    listIndex: number,
    optionId: string | null,
  ): Promise<string[]>;
}

export const visibleSheets = ({ content }: StoredCase, progress: CaseProgress): Sheet[] =>
  (content.sheets?.sheets ?? []).filter(
    ({ id, startsHidden }) => !startsHidden || progress.revealedSheetIds?.includes(id),
  );

export function createSheets(db: MysteryDatabase, clock: TimeSource): Sheets {
  /** Deriving the digest is slow on purpose, and the same choices are checked many times. */
  const known = new Map<string, Promise<boolean>>();
  const isRight = ({ salt, digest }: Sheet, text: string, iterations: number) => {
    const key = `${salt} ${text}`;
    const check =
      known.get(key) ??
      deriveBits(text, fromBase64(salt), iterations).then((bits) => toBase64(bits) === digest);
    known.set(key, check);
    return check;
  };

  const choicesOf = (progress: CaseProgress, sheetId: string, length: number) =>
    Array.from({ length }, (_, index) => progress.sheetChoices?.[sheetId]?.[index] ?? null);

  async function findGroup(caseId: string): Promise<string[]> {
    const stored = await db.cases.get(caseId);
    const progress = await db.progress.get(caseId);
    if (!stored?.content.sheets || !progress) return [];
    const { lists, sheets } = stored.content.sheets;
    const done = progress.confirmedSheetIds ?? [];
    const right: string[] = [];
    for (const sheet of visibleSheets(stored, progress)) {
      if (done.includes(sheet.id)) continue;
      const text = combineAnswers(choicesOf(progress, sheet.id, lists.length));
      if (text === null) continue;
      if (await isRight(sheet, text, stored.manifest.kdfIterations)) right.push(sheet.id);
    }
    // Hidden sheets count too: otherwise one that arrives later would be confirmed on its own.
    return right.length >= groupSize(sheets.length - done.length) ? right : [];
  }

  return {
    list: (caseId) =>
      db.transaction("r", db.tables, async () => {
        const stored = await db.cases.get(caseId);
        const progress = await db.progress.get(caseId);
        if (!stored?.content.sheets || !progress) return null;
        const { lists, sheets } = stored.content.sheets;
        const done = progress.confirmedSheetIds ?? [];
        return {
          lists,
          sheets: visibleSheets(stored, progress).map(({ id, title, itemId, focus }) => ({
            id,
            title,
            ...(itemId !== undefined && { itemId }),
            ...(focus && { focus }),
            choices: choicesOf(progress, id, lists.length),
            isConfirmed: done.includes(id),
            isNew: progress.unseenIds?.includes(id) ?? false,
          })),
          confirmed: done.length,
          nextGroup: groupSize(sheets.length - done.length),
        };
      }),

    choose: async (caseId, sheetId, listIndex, optionId) => {
      await db.transaction("rw", db.tables, async () => {
        const stored = await db.cases.get(caseId);
        const progress = await openProgress(db, clock, caseId);
        if (!stored?.content.sheets || typeof progress === "string") return;
        const { lists } = stored.content.sheets;
        const list = lists[listIndex];
        const isKnown =
          list !== undefined &&
          (optionId === null || list.options.some(({ id }) => id === optionId)) &&
          visibleSheets(stored, progress).some(({ id }) => id === sheetId) &&
          !progress.confirmedSheetIds?.includes(sheetId);
        if (!isKnown) return;
        const choices = choicesOf(progress, sheetId, lists.length);
        choices[listIndex] = optionId;
        await db.progress.put({
          ...progress,
          sheetChoices: { ...progress.sheetChoices, [sheetId]: choices },
        });
      });
      // Outside a transaction: IndexedDB would close it while the digests run.
      const found = await findGroup(caseId);
      if (found.length === 0) return [];
      return db.transaction("rw", db.tables, async () => {
        const progress = await openProgress(db, clock, caseId);
        if (typeof progress === "string") return [];
        const done = progress.confirmedSheetIds ?? [];
        const group = found.filter((id) => !done.includes(id));
        if (group.length === 0) return [];
        progress.confirmedSheetIds = [...done, ...group];
        progress.notices.push({
          title: "Fichas confirmadas",
          body: group.length === 1 ? "Você acertou." : `Você acertou ${String(group.length)} juntas.`,
          target: { kind: "sheet", id: group[0] ?? "" },
        });
        await react(db, progress);
        return group;
      });
    },
  };
}
