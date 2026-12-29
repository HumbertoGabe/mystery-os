import { splitStoredId, storedId } from "../../case-engine/ids.ts";
import { placeName, rowTitle, statementsOf, zoneOfTable } from "../../case-engine/places.ts";
import { fireRules, type Deeds } from "../../case-engine/rules.ts";
import { ARCHIVE, INBOX, WEB, type Action, type ToolId } from "../../case-engine/schemas.ts";
import type { CaseProgress, MysteryDatabase, Notice, StoredCase } from "../../storage/database.ts";
import type { Custody, CustodyAction, ChainLink, CustodyLine, EvidenceItem } from "./types.ts";

// Building blocks that must run inside a transaction started by the caller.

const shorten = (text: string) => (text.length > 60 ? `${text.slice(0, 60).trimEnd()}…` : text);

/** A message or statement, which is evidence without being a file. Null for messages to the investigator. */
export function findRecord({ content }: StoredCase, itemId: string) {
  const mail = content.mail.find(({ id }) => id === itemId);
  if (mail) {
    if (mail.deviceId === INBOX) return null;
    return { kind: "mail" as const, deviceId: mail.deviceId, title: mail.subject || "(sem assunto)" };
  }
  for (const { deviceId, messages } of content.conversations) {
    const message = messages.find(({ id }) => id === itemId);
    if (!message) continue;
    const { sender, text } = message;
    const start = shorten(text);
    return { kind: "message" as const, deviceId, title: `${sender}: ${start || "anexo"}` };
  }
  const page = content.pages?.find(({ id }) => id === itemId);
  if (page) return { kind: "page" as const, deviceId: WEB, title: page.title };
  for (const table of content.tables ?? []) {
    const row = table.rows.find(({ id }) => id === itemId);
    if (!row) continue;
    const { deviceId = ARCHIVE } = table;
    const title = rowTitle(table, row, zoneOfTable(content, table.deviceId));
    return { kind: "record" as const, deviceId, title };
  }
  for (const interview of content.interviews ?? []) {
    const statement = statementsOf(interview).find(({ id }) => id === itemId);
    if (!statement) continue;
    const title = `${interview.name}: ${shorten(statement.text)}`;
    return { kind: "statement" as const, deviceId: interview.id, title };
  }
  return null;
}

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

/** What the player did in this case, for rules and hints. */
export async function deedsOf(db: MysteryDatabase, progress: CaseProgress): Promise<Deeds> {
  const log = await db.actions.where("caseId").equals(progress.caseId).toArray();
  return {
    opened: (id) => progress.openedIds.includes(id),
    analyzed: (id, tool) =>
      log.some((line) => line.action === "analyzed" && line.itemId === id && line.tool === tool),
    unlocked: (id) => progress.unlockedIds.includes(id),
    evidenceSaved: (id) => log.some((line) => line.action === "collected" && line.itemId === id),
    contradicted: (one, other) =>
      progress.contradictions?.some((pair) => pair.includes(one) && pair.includes(other)) ?? false,
    reportFailed: (times) => (progress.failedAttempts ?? 0) >= times,
    granted: (id) => progress.requests?.[id]?.some(({ isGranted }) => isGranted) ?? false,
    identified: (count) => (progress.confirmedSheetIds?.length ?? 0) >= count,
  };
}

/**
 * Fires the rules that the last action made possible, in the same transaction as the action.
 * Updates `progress`, which must be the current one.
 */
export async function react(db: MysteryDatabase, progress: CaseProgress): Promise<void> {
  const { caseId } = progress;
  const stored = await db.cases.get(caseId);
  if (!stored) return;
  const { rules, devices, report, mail } = stored.content;
  const actions = fireRules(rules, progress, await deedsOf(db, progress));

  const apply = async (action: Action): Promise<Notice | undefined> => {
    if (action.type === "notify") return { title: action.title, body: action.body };
    if (action.type === "addDevice") {
      const device = devices.find(({ id }) => id === action.deviceId);
      if (!device || progress.revealedDeviceIds.includes(device.id)) return undefined;
      progress.revealedDeviceIds.push(device.id);
      for (const id of device.volumeIds) {
        await db.volumes.update(storedId(caseId, id), { isMounted: true });
      }
      progress.unseenIds = [...(progress.unseenIds ?? []), device.id];
      return {
        title: "Novo dispositivo",
        body: device.name,
        target: { kind: "device", id: device.id },
      };
    }
    if (action.type === "revealQuestion") {
      const question = report.questions.find(({ id }) => id === action.questionId);
      const isNew = question?.startsHidden && !progress.revealedQuestionIds.includes(question.id);
      if (!isNew) return undefined;
      progress.revealedQuestionIds.push(question.id);
      progress.unseenIds = [...(progress.unseenIds ?? []), question.id];
      return {
        title: "Novo quesito no laudo",
        body: question.text,
        target: { kind: "question", id: question.id },
      };
    }
    if (action.type === "revealSheet") {
      const sheet = stored.content.sheets?.sheets.find(({ id }) => id === action.sheetId);
      if (!sheet?.startsHidden || progress.revealedSheetIds?.includes(sheet.id)) return undefined;
      progress.revealedSheetIds = [...(progress.revealedSheetIds ?? []), sheet.id];
      progress.unseenIds = [...(progress.unseenIds ?? []), sheet.id];
      return {
        title: "Nova ficha",
        body: sheet.title,
        target: { kind: "sheet", id: sheet.id },
      };
    }
    if (action.type === "revealInterview") {
      const person = stored.content.interviews?.find(({ id }) => id === action.interviewId);
      const known = progress.revealedInterviewIds ?? [];
      if (!person?.startsHidden || known.includes(person.id)) return undefined;
      progress.revealedInterviewIds = [...known, person.id];
      progress.unseenIds = [...(progress.unseenIds ?? []), person.id];
      return {
        title: "Mais alguém para ouvir",
        body: person.name,
        target: { kind: "interview", id: person.id },
      };
    }
    if (action.type === "revealRequest") {
      const request = stored.content.requests?.find(({ id }) => id === action.requestId);
      const known = progress.revealedRequestIds ?? [];
      if (!request?.startsHidden || known.includes(request.id)) return undefined;
      progress.revealedRequestIds = [...known, request.id];
      progress.unseenIds = [...(progress.unseenIds ?? []), request.id];
      return {
        title: "Novo pedido possível",
        body: request.title,
        target: { kind: "request", id: request.id },
      };
    }
    if (action.type === "revealTable") {
      const table = stored.content.tables?.find(({ id }) => id === action.tableId);
      const known = progress.revealedTableIds ?? [];
      if (!table?.startsHidden || known.includes(table.id)) return undefined;
      progress.revealedTableIds = [...known, table.id];
      progress.unseenIds = [...(progress.unseenIds ?? []), table.id];
      return {
        title: "Novo registro no arquivo",
        body: table.title,
        target: { kind: "table", id: table.id },
      };
    }
    if (action.type === "deliverToInbox") {
      const message = mail.find(({ id }) => id === action.messageId);
      if (!message || progress.inboxIds.includes(message.id)) return undefined;
      progress.inboxIds.push(message.id);
      return {
        title: "Novo e-mail para você",
        body: `${message.from}: ${message.subject}`,
        target: { kind: "mail", id: message.id },
      };
    }
    return undefined;
  };
  for (const action of actions) {
    const notice = await apply(action);
    if (notice) progress.notices.push(notice);
  }
  await db.progress.put(progress);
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
  const stored = original ? undefined : await db.cases.get(caseId);
  const deleted = stored?.content.deleted?.find(({ id }) => id === current);
  const name = original?.name ?? deleted?.name ?? (stored && findRecord(stored, current)?.title) ?? "";
  chain.unshift({ itemId: current, name });
  return chain;
}

export async function deviceOf(db: MysteryDatabase, caseId: string, itemId: string) {
  const entry = await db.entries.get(storedId(caseId, itemId));
  const volumeId = entry && splitStoredId(entry.volumeId)?.itemId;
  const stored = await db.cases.get(caseId);
  const deleted = stored?.content.deleted?.find(({ id }) => id === itemId);
  return stored?.content.devices.find(
    ({ id, volumeIds }) =>
      id === deleted?.deviceId || (volumeId !== undefined && volumeIds.includes(volumeId)),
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
  const content = (await db.cases.get(caseId))?.content;
  return {
    deviceName: (content && placeName(content, source.deviceId)) ?? "",
    chain,
    log: log.sort((a, b) => a.sequence - b.sequence),
  };
}
