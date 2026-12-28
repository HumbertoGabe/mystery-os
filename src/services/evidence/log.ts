import { splitStoredId, storedId } from "../../case-engine/ids.ts";
import type { ToolId } from "../../case-engine/schemas.ts";
import type { CaseProgress, MysteryDatabase } from "../../storage/database.ts";
import type { Custody, CustodyAction, ChainLink, CustodyLine, EvidenceItem } from "./types.ts";

// Building blocks that must run inside a transaction started by the caller.

export type TimeSource = { take(): number };

export type ProgressState = "CASE_NOT_OPEN" | "CASE_CLOSED" | CaseProgress;

/** The progress of a case, with the pending time added, if the player may still work on it. */
export async function openProgress(
  db: MysteryDatabase,
  clock: TimeSource,
  caseId: string,
): Promise<ProgressState> {
  const progress = await db.progress.get(caseId);
  if (!progress || (await db.settings.get("activeCaseId"))?.value !== caseId) {
    return "CASE_NOT_OPEN";
  }
  if (progress.status === "closed") return "CASE_CLOSED";
  progress.investigationMs += clock.take();
  await db.progress.put(progress);
  return progress;
}

/** Adds one line to the log. Updates `progress`, which must be the current one. */
export async function record(
  db: MysteryDatabase,
  progress: CaseProgress,
  itemId: string,
  action: CustodyAction,
  tool?: ToolId,
): Promise<void> {
  progress.lastSequence += 1;
  await db.progress.put(progress);
  await db.actions.add({
    caseId: progress.caseId,
    itemId,
    action,
    sequence: progress.lastSequence,
    investigationMs: progress.investigationMs,
    ...(tool && { tool }),
  });
}

/** From the original on the device down to the item. */
export async function chainOf(
  db: MysteryDatabase,
  caseId: string,
  itemId: string,
): Promise<ChainLink[]> {
  const chain: ChainLink[] = [];
  let current = itemId;
  for (;;) {
    const derived = await db.derived.get([caseId, current]);
    if (!derived) break;
    chain.unshift({ itemId: current, name: derived.name, method: derived.method });
    current = derived.parentItemId;
  }
  const original = await db.entries.get(storedId(caseId, current));
  chain.unshift({ itemId: current, name: original?.name ?? "" });
  return chain;
}

export async function deviceOf(db: MysteryDatabase, caseId: string, itemId: string) {
  const entry = await db.entries.get(storedId(caseId, itemId));
  const volumeId = entry && splitStoredId(entry.volumeId)?.itemId;
  const stored = await db.cases.get(caseId);
  return stored?.content.devices.find(
    ({ volumeIds }) => volumeId !== undefined && volumeIds.includes(volumeId),
  );
}

export async function custodyOf(db: MysteryDatabase, evidence: EvidenceItem): Promise<Custody> {
  const { caseId, source } = evidence;
  const chain = await chainOf(db, caseId, source.itemId);
  const log: CustodyLine[] = [];
  for (const { itemId, name } of chain) {
    const actions = await db.actions.where("[caseId+itemId]").equals([caseId, itemId]).toArray();
    log.push(...actions.map((action) => ({ ...action, itemName: name })));
  }
  const device = (await db.cases.get(caseId))?.content.devices.find(
    ({ id }) => id === source.deviceId,
  );
  return {
    deviceName: device?.name ?? "",
    chain,
    log: log.sort((a, b) => a.sequence - b.sequence),
  };
}
