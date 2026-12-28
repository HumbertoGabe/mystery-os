import type { MysteryDatabase } from "../../storage/database.ts";
import type { LoggedError } from "./errors.ts";

type Environment = {
  gameVersion: string;
  userAgent: string;
  isPersisted: boolean | null;
  errors: LoggedError[];
};

/** Versions, IDs, event types and error codes. Never titles, names, texts, passwords or answers. */
export async function writeDiagnostics(
  db: MysteryDatabase,
  environment: Environment,
): Promise<string> {
  const data = await db.transaction("r", db.tables, async () => {
    const counts: Record<string, number> = {};
    for (const table of db.tables) counts[table.name] = await table.count();
    const cases = [];
    for (const { id, manifest } of await db.cases.toArray()) {
      const progress = await db.progress.get(id);
      const actions = await db.actions.where("caseId").equals(id).toArray();
      cases.push({
        id,
        version: manifest.version,
        ...(progress && {
          status: progress.status,
          investigationMs: progress.investigationMs,
          revealedDeviceIds: progress.revealedDeviceIds,
          revealedQuestionIds: progress.revealedQuestionIds,
          firedRuleIds: progress.firedRuleIds,
          inboxIds: progress.inboxIds,
          openedIds: progress.openedIds,
          unlockedIds: progress.unlockedIds,
          hintsGiven: progress.hintsGiven.map(({ factId, level }) => ({ factId, level })),
        }),
        events: actions.map(({ sequence, itemId, action, tool, investigationMs }) => ({
          sequence,
          itemId,
          action,
          investigationMs,
          ...(tool && { tool }),
        })),
      });
    }
    return { counts, cases };
  });
  const report = {
    createdAt: new Date().toISOString(),
    databaseVersion: db.verno,
    ...environment,
    ...data,
  };
  return JSON.stringify(report, null, 2);
}
