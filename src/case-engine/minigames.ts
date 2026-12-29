import { sha256 } from "../services/crypto/hash.ts";
import type { MysteryDatabase } from "../storage/database.ts";

/** What the player is doing when a mini-game comes up. */
export type MiniGameKind = "extract" | "decode";

export interface MiniGames {
  isSolved(kind: MiniGameKind, bytes: Uint8Array): Promise<boolean>;
  /** Kept with the progress of the open case. */
  solve(kind: MiniGameKind, bytes: Uint8Array): Promise<void>;
  /** How many different contents, so that the games can take turns. */
  solvedCount(kind: MiniGameKind): Promise<number>;
}

export function createMiniGames(db: MysteryDatabase): MiniGames {
  /** By content, so a copy of a file that was already solved does not ask again. */
  const keyOf = async (kind: MiniGameKind, bytes: Uint8Array) =>
    `${kind}:${(await sha256(bytes)).slice(0, 16)}`;

  const current = () =>
    db.transaction("r", db.settings, db.progress, async () => {
      const caseId = (await db.settings.get("activeCaseId"))?.value;
      return caseId === undefined ? undefined : db.progress.get(caseId);
    });

  return {
    isSolved: async (kind, bytes) => {
      // Read first: screens that follow this query lose track after waiting for the hash.
      const solved = (await current())?.solvedGames ?? [];
      return solved.includes(await keyOf(kind, bytes));
    },

    solve: async (kind, bytes) => {
      const key = await keyOf(kind, bytes);
      await db.transaction("rw", db.settings, db.progress, async () => {
        const progress = await current();
        const solved = progress?.solvedGames ?? [];
        if (!progress || solved.includes(key)) return;
        await db.progress.put({ ...progress, solvedGames: [...solved, key] });
      });
    },

    solvedCount: async (kind) =>
      ((await current())?.solvedGames ?? []).filter((key) => key.startsWith(`${kind}:`)).length,
  };
}
