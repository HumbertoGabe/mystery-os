import { contradictionsOf, emptyBoard, prune, type Board } from "../services/board/board.ts";
import { openProgress, react, type TimeSource } from "../services/evidence/log.ts";
import type { MysteryDatabase } from "../storage/database.ts";
import { isReopenable } from "./reports.ts";

export interface Boards {
  read(caseId: string): Promise<Board>;
  /**
   * Resolves to the saved board, or to null if the player may not work on this case now.
   * A case that can be reopened is, since the player went back to work on it.
   */
  change(caseId: string, change: (board: Board) => Board): Promise<Board | null>;
}

export function createBoards(db: MysteryDatabase, clock: TimeSource): Boards {
  const evidenceOf = (caseId: string) => db.evidence.where("caseId").equals(caseId).toArray();

  return {
    read: async (caseId) => {
      const evidence = await evidenceOf(caseId);
      const board = (await db.progress.get(caseId))?.board ?? emptyBoard;
      return prune(board, new Set(evidence.map(({ id }) => id)));
    },

    change: (caseId, change) =>
      db.transaction("rw", db.tables, async () => {
        let progress = await openProgress(db, clock, caseId);
        if (progress === "CASE_CLOSED" && (await isReopenable(db, caseId))) {
          await db.progress.update(caseId, { status: "active" });
          progress = await openProgress(db, clock, caseId);
        }
        if (typeof progress === "string") return null;
        const itemOf = new Map(
          (await evidenceOf(caseId)).map(({ id, source }) => [id, source.itemId]),
        );
        const evidenceIds = new Set(itemOf.keys());
        const board = prune(change(prune(progress.board ?? emptyBoard, evidenceIds)), evidenceIds);
        progress.board = board;

        // Kept after the link is gone, as the custody log keeps what was once collected.
        const known = progress.contradictions ?? [];
        const found = contradictionsOf(board).flatMap(([a, b]): [string, string][] => {
          const [one, other] = [itemOf.get(a), itemOf.get(b)];
          const isNew =
            one !== undefined &&
            other !== undefined &&
            !known.some((pair) => pair.includes(one) && pair.includes(other));
          return isNew ? [[one, other]] : [];
        });
        if (found.length > 0) progress.contradictions = [...known, ...found];
        await db.progress.put(progress);
        if (found.length > 0) await react(db, progress);
        return board;
      }),
  };
}
