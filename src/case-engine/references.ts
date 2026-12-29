import { z } from "zod";
import { normalizeName } from "../services/vfs/names.ts";
import { DERIVED_ID } from "./ids.ts";
import { statementsOf } from "./places.ts";
import { normalizeAddress } from "./web.ts";
import { ARCHIVE, INBOX, WEB, type CaseContent, type Condition } from "./schemas.ts";

/**
 * Problems a schema cannot see: repeated IDs, broken references and impossible trees.
 * Each one names IDs only, never titles or content.
 */
export function findBrokenReferences(
  content: CaseContent,
  blobs: ReadonlyMap<string, Uint8Array>,
): string[] {
  const problems: string[] = [];
  const { devices, volumes, entries, mail, conversations, rules, hints, report } = content;
  const { interviews = [], requests = [], pages = [], tables = [], deleted = [], map } = content;

  const seen = new Set<string>();
  const messages = conversations.flatMap((conversation) => conversation.messages);
  for (const { id } of [
    ...content.people,
    ...devices,
    ...volumes,
    ...entries,
    ...mail,
    ...conversations,
    ...messages,
    ...rules,
    ...report.questions,
    ...report.endings,
    ...(report.groups ?? []),
    ...(report.decisions ?? []),
    ...(content.sheets?.sheets ?? []),
    ...deleted,
    ...(map?.places ?? []),
    ...tables,
    ...tables.flatMap(({ rows }) => rows),
    ...pages,
    ...requests,
    ...interviews,
    ...interviews.flatMap(({ topics, confrontations }) => [...topics, ...confrontations]),
    ...interviews.flatMap(statementsOf),
  ]) {
    if (seen.has(id)) problems.push(`repeated id ${id}`);
    seen.add(id);
  }

  const entryById = new Map(entries.map((entry) => [entry.id, entry]));
  const deviceIds = new Set(devices.map(({ id }) => id));
  const questionIds = new Set(report.questions.map(({ id }) => id));
  const factIds = new Set(hints.map(({ factId }) => factId));
  const mailIds = new Set(mail.map(({ id }) => id));
  const inboxIds = new Set(
    mail.filter(({ deviceId }) => deviceId === INBOX).map(({ id }) => id),
  );
  if (deviceIds.has(INBOX)) problems.push(`${INBOX} is a reserved id`);
  const targetIds = new Set([
    ...entryById.keys(),
    ...mailIds,
    ...messages.map(({ id }) => id),
    ...interviews.flatMap(statementsOf).map(({ id }) => id),
    ...pages.map(({ id }) => id),
    ...deleted.map(({ id }) => id),
    ...tables.flatMap(({ rows }) => rows.map(({ id }) => id)),
  ]);
  for (const id of [WEB, ARCHIVE]) {
    if (deviceIds.has(id)) problems.push(`${id} is a reserved id`);
  }
  if (map) {
    const isInside = ([x = 0, y = 0]: number[]) =>
      x >= 0 && y >= 0 && x <= map.width && y <= map.height;
    const drawn = [...map.areas, ...map.roads].flatMap(({ points }) => points);
    if (!drawn.every(isInside)) problems.push("a drawing is outside the map");
    for (const { id, x, y } of map.places) {
      if (!isInside([x, y])) problems.push(`${id} is outside the map`);
    }
  }
  for (const { id, deviceId } of deleted) {
    if (!deviceIds.has(deviceId)) problems.push(`${id} refers to missing ${deviceId}`);
  }
  const tableIds = new Set(tables.flatMap(({ id, deviceId }) => (deviceId ? [] : [id])));
  for (const { id, deviceId, startsHidden, columns, rows, app } of tables) {
    if (deviceId !== undefined && !deviceIds.has(deviceId)) {
      problems.push(`${id} refers to missing ${deviceId}`);
    }
    if (app !== undefined) {
      const [first, second] = columns;
      const isRight = app === "calls" ? first?.type === "time" && second : first?.type === "text";
      if (deviceId === undefined || !isRight) problems.push(`${id} is not for ${app}`);
    }
    if (deviceId !== undefined && startsHidden) problems.push(`${id} arrives with its device`);
    for (const row of rows) {
      if (row.cells.length !== columns.length) problems.push(`${row.id} has the wrong cells`);
      const hasBadTime = row.cells.some(
        (cell, index) =>
          columns[index]?.type === "time" && cell !== "" && !z.iso.datetime().safeParse(cell).success,
      );
      if (hasBadTime) problems.push(`${row.id} has an invalid time`);
    }
  }
  const addresses = new Set<string>();
  for (const { id, address } of pages) {
    const normal = normalizeAddress(address);
    if (addresses.has(normal)) problems.push(`${id} repeats an address`);
    addresses.add(normal);
  }
  const requestIds = new Set(requests.map(({ id }) => id));
  const interviewIds = new Set(interviews.map(({ id }) => id));

  const sheetIds = new Set(content.sheets?.sheets.map(({ id }) => id));

  const need = (known: { has(id: string): boolean }, id: string, from: string) => {
    if (!known.has(id)) problems.push(`${from} refers to missing ${id}`);
  };
  const needTarget = (id: string, from: string) => {
    if (!DERIVED_ID.test(id)) need(targetIds, id, from);
  };

  const mounted = devices.flatMap((device) => device.volumeIds);
  if (new Set(mounted).size !== mounted.length) problems.push("volume in two devices");
  const volumeById = new Map(volumes.map((volume) => [volume.id, volume]));
  for (const device of devices) {
    for (const volumeId of device.volumeIds) need(volumeById, volumeId, device.id);
    const { wallpaper } = device.profile ?? {};
    if (wallpaper !== undefined) {
      const picture = entryById.get(wallpaper);
      if (picture?.kind !== "file" || !device.volumeIds.includes(picture.volumeId)) {
        problems.push(`${device.id} has a wallpaper that is not on it`);
      }
    }
  }
  for (const volume of volumes) {
    if (!mounted.includes(volume.id)) problems.push(`volume ${volume.id} has no device`);
    const root = entryById.get(volume.rootId);
    if (root?.kind !== "directory" || root.parentId !== null || root.volumeId !== volume.id) {
      problems.push(`volume ${volume.id} has an invalid root`);
    }
  }

  const names = new Set<string>();
  for (const entry of entries) {
    if (entry.kind === "file") {
      const size = blobs.get(entry.blobId)?.length;
      if (size === undefined) problems.push(`${entry.id} has no bytes`);
      else if (size !== entry.size) problems.push(`${entry.id} has the wrong size`);
    }
    if (entry.parentId === null) {
      if (volumeById.get(entry.volumeId)?.rootId !== entry.id) {
        problems.push(`${entry.id} is outside every folder`);
      }
      continue;
    }
    if (normalizeName(entry.name) !== entry.name) problems.push(`${entry.id} has an invalid name`);
    const key = `${entry.parentId}/${entry.name}`;
    if (names.has(key)) problems.push(`${entry.id} repeats a name`);
    names.add(key);
    const parent = entryById.get(entry.parentId);
    if (parent?.kind !== "directory" || parent.volumeId !== entry.volumeId) {
      problems.push(`${entry.id} has an invalid parent`);
    }
    let above = parent;
    for (let depth = 0; above?.parentId; depth += 1) {
      if (depth > entries.length) {
        problems.push(`${entry.id} is inside itself`);
        break;
      }
      above = entryById.get(above.parentId);
    }
  }

  for (const message of mail) {
    if (message.deviceId !== INBOX) need(deviceIds, message.deviceId, message.id);
    for (const id of message.attachmentIds) need(entryById, id, message.id);
  }
  for (const conversation of conversations) {
    need(deviceIds, conversation.deviceId, conversation.id);
    for (const message of conversation.messages) {
      for (const id of message.attachmentIds) need(entryById, id, message.id);
    }
  }

  for (const sharedId of new Set(conversations.flatMap((one) => one.sharedId ?? []))) {
    const sides = conversations.filter((one) => one.sharedId === sharedId);
    if (sides.length < 2) problems.push(`${sharedId} has a single conversation`);
    if (new Set(sides.map(({ deviceId }) => deviceId)).size !== sides.length) {
      problems.push(`${sharedId} repeats a device`);
    }
  }

  const checkCondition = (condition: Condition, from: string) => {
    if ("targetId" in condition) needTarget(condition.targetId, from);
    if ("targetIds" in condition) {
      const [one, other] = condition.targetIds;
      if (one === other) problems.push(`${from} contradicts ${one} with itself`);
      for (const id of condition.targetIds) needTarget(id, from);
    }
    if ("requestId" in condition) need(requestIds, condition.requestId, from);
    if ("of" in condition) {
      for (const part of condition.of) checkCondition(part, from);
    }
  };
  for (const rule of rules) {
    checkCondition(rule.when, rule.id);
    for (const action of rule.then) {
      if (action.type === "addDevice") need(deviceIds, action.deviceId, rule.id);
      if (action.type === "revealQuestion") need(questionIds, action.questionId, rule.id);
      if (action.type === "deliverToInbox") need(inboxIds, action.messageId, rule.id);
      if (action.type === "revealSheet") need(sheetIds, action.sheetId, rule.id);
      if (action.type === "revealRequest") need(requestIds, action.requestId, rule.id);
      if (action.type === "revealTable") need(tableIds, action.tableId, rule.id);
      if (action.type === "revealInterview") need(interviewIds, action.interviewId, rule.id);
    }
  }
  for (const hint of hints) {
    need(questionIds, hint.questionId, hint.factId);
    for (const id of hint.needsFacts) need(factIds, id, hint.factId);
    checkCondition(hint.reachedWhen, hint.factId);
  }

  for (const { id, accepts } of requests) for (const itemId of accepts) needTarget(itemId, id);
  for (const interview of interviews) {
    const ownIds = new Set(statementsOf(interview).map(({ id }) => id));
    for (const { id, needs } of interview.topics) if (needs) checkCondition(needs, id);
    for (const { id, statementId, accepts } of interview.confrontations) {
      need(ownIds, statementId, id);
      for (const itemId of accepts) needTarget(itemId, id);
    }
  }
  for (const { id, itemId } of content.sheets?.sheets ?? []) {
    if (itemId !== undefined) need(entryById, itemId, id);
  }
  for (const question of report.questions) {
    const isChoice = question.type === "single" || question.type === "multiple";
    if (isChoice !== (question.options !== undefined)) {
      problems.push(`${question.id} has the wrong options`);
    }
    const isDate = question.type === "date";
    if (isDate !== (question.precision !== undefined && question.timeZone !== undefined)) {
      problems.push(`${question.id} has the wrong precision`);
    }
    for (const id of question.acceptedEvidence) needTarget(id, question.id);
  }
  for (const { sources } of report.revelations ?? []) {
    for (const { itemId, originId } of sources) {
      needTarget(itemId, "a revelation");
      need(targetIds, originId, "a revelation");
    }
  }
  const grouped = new Set<string>();
  for (const { id, questionIds: together } of report.groups ?? []) {
    for (const questionId of together) {
      need(questionIds, questionId, id);
      if (grouped.has(questionId)) problems.push(`${id} repeats ${questionId}`);
      grouped.add(questionId);
    }
  }
  const optionsOf = new Map(
    report.decisions?.map(({ id, options }) => [id, new Set(options.map((one) => one.id))]),
  );
  for (const { id, appearsWhen } of report.decisions ?? []) {
    if (questionIds.has(id)) problems.push(`repeated id ${id}`);
    if (appearsWhen) checkCondition(appearsWhen, id);
  }
  for (const ending of report.endings) {
    for (const id of ending.selectedBy) need(questionIds, id, ending.id);
    if (ending.needs?.path) checkCondition(ending.needs.path, ending.id);
    for (const { decisionId, optionId } of ending.needs?.choices ?? []) {
      need(optionsOf.get(decisionId) ?? new Set<string>(), optionId, ending.id);
    }
  }
  return problems;
}
