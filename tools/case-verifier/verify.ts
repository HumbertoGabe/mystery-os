import { gradeReport, MAX_EVIDENCE, type GivenAnswer, type Way } from "../../src/case-engine/report.ts";
import { readPackage } from "../../src/case-engine/package.ts";
import { chooseHint, type GivenHint } from "../../src/case-engine/hints.ts";
import { fireRules, holds, type RuleState } from "../../src/case-engine/rules.ts";
import { joinPieces } from "../../src/case-engine/recovery.ts";
import { findRows } from "../../src/case-engine/tables.ts";
import { showCell, statementsOf, zoneOfTable } from "../../src/case-engine/places.ts";
import { groupSize } from "../../src/case-engine/sheets.ts";
import { normalizeAddress, searchPages } from "../../src/case-engine/web.ts";
import { INBOX, type CasePackage, type Condition, type Needs } from "../../src/case-engine/schemas.ts";
import {
  canonicalAnswer,
  normalizePassword,
  type Answer,
} from "../../src/services/crypto/canonical.ts";
import { derivedItemId, sha256 } from "../../src/services/crypto/hash.ts";
import { openLock, readLock } from "../../src/services/crypto/locks.ts";
import { extractZip } from "../../src/services/forensics/archives.ts";
import { decodeSteps } from "../../src/services/forensics/codecs.ts";
import { readMetadata } from "../../src/services/forensics/metadata.ts";
import { readPdfText } from "../../src/services/forensics/pdf.ts";
import { identify } from "../../src/services/forensics/signatures.ts";
import { findStrings } from "../../src/services/forensics/strings.ts";
import { decodeText } from "../../src/shared/text.ts";
import { resolveItem } from "../case-builder/seal.ts";
import type {
  CaseSource,
  LockStory,
  Proof,
  SourceContent,
  SourceEnding,
  SourceNode,
  SourceQuestion,
  SourceSheet,
} from "../case-builder/source.ts";
import { belongings, givesPassword, inconsistencies, storyProblems } from "./world.ts";

type Count = { passed: number; total: number };

/** Safe to show the player: counts and IDs, never content. */
export type Verification = {
  caseId: string;
  clues: Count & { visual: number };
  facts: Count;
  locks: Count;
  questions: Count;
  endings: Count;
  /** Facts of the questions, each with its three hints. */
  hints: Count;
  /** Different ways of finding things out, among those the game offers. */
  variety: number;
  /** Rules that fire while the player investigates. */
  reactions: Count;
  /** Sheets that the player can get right. Zero in a case without them. */
  sheets: Count;
  /** What people may say that the player can hear. */
  statements: Count;
  pages: Count;
  /** Files, messages and records of the devices that no puzzle uses, among all of them. */
  everyday: Count;
  failures: string[];
  warnings: string[];
};

type DeclaredLock = {
  id: string;
  password: string;
  isExact: boolean;
  passwordFact: string;
  story: LockStory | undefined;
};

/** A file or message the player can get. Files may come out of other files. */
type Item = {
  bytes: Uint8Array;
  /** Set for a PDF, whose bytes do not show what the player reads. */
  pdfText?: string;
  name: string;
  /** What must arrive first: a volume, a device or, for the inbox, the message itself. */
  place: string;
  kind: "file" | "mail" | "message" | "statement" | "page" | "record";
  /** How the player gets it, when the kind does not say it all. */
  way?: "confrontation" | "archive search" | "device record" | "recovery";
  parentId?: string;
  /** Set when the item comes out of a protected file. */
  lock?: DeclaredLock;
};

const NEUTRAL_ID = /^(f|d|dev|vol|p|m|c|r|q|o|e|k|s|lock|sh|li|iv|tp|cf|st|rq|pg|tb|rw|mp|gr|dc)-\d{3,5}(-root)?$/;
/** Shorter texts, such as "7", would be found everywhere. */
const SHORTEST_SECRET = 3;
/** A case that is only reading, or where nothing happens, was boring to play. */
const LEAST_VARIETY = 3;
const MINUTES_PER_REACTION = 5;

function declaredLocks(source: CaseSource): DeclaredLock[] {
  const locks: DeclaredLock[] = [];
  const visitContent = (content: SourceContent) => {
    if (typeof content === "string" || content instanceof Uint8Array) return;
    if ("zip" in content) {
      Object.values(content.zip).forEach(visitContent);
      return;
    }
    const { id, password, normalization, passwordFact, story } = content.lock;
    locks.push({ id, password, passwordFact, story, isExact: normalization === "exact" });
    visitContent(content.content);
  };
  const visitNode = (node: SourceNode) => {
    if ("children" in node) node.children.forEach(visitNode);
    else visitContent(node.content);
  };
  for (const { volumes } of source.devices) {
    for (const { children } of volumes) children.forEach(visitNode);
  }
  for (const { pieces } of source.deleted ?? []) {
    for (const piece of pieces) if (!(typeof piece === "object" && "lost" in piece)) visitContent(piece);
  }
  return locks;
}

const permutations = (items: number[]): number[][] =>
  items.length === 0
    ? [[]]
    : items.flatMap((item) =>
        permutations(items.filter((one) => one !== item)).map((rest) => [item, ...rest]),
      );

/** Every file of the package and everything that comes out of them, with the game's own services. */
async function collectItems(opened: CasePackage, locks: DeclaredLock[], failures: string[]) {
  const items = new Map<string, Item>();
  const openedLocks = new Set<string>();
  const lockById = new Map(locks.map((lock) => [lock.id, lock]));

  const add = async (id: string, item: Item): Promise<void> => {
    const pdfText = await readPdfText(item.bytes);
    items.set(id, pdfText === null ? item : { ...item, pdfText });
    const { bytes, place } = item;
    const archive = extractZip(bytes);
    if (archive.ok) {
      for (const { path, bytes: inner } of archive.value) {
        const childId = await derivedItemId(id, "extract", path);
        await add(childId, { kind: "file", bytes: inner, name: path, place, parentId: id });
      }
    }
    const header = readLock(bytes)?.header;
    if (!header) return;
    const lock = lockById.get(header.lockId);
    const content = lock && (await openLock(bytes, lock.password));
    if (!lock || !content) {
      failures.push(`${header.lockId} does not open with its password`);
      return;
    }
    openedLocks.add(lock.id);
    const childId = await derivedItemId(id, "decrypt");
    await add(childId, {
      bytes: content.bytes,
      kind: "file",
      name: content.name,
      place,
      parentId: id,
      lock,
    });
  };

  for (const entry of opened.content.entries) {
    if (entry.kind !== "file") continue;
    const bytes = opened.blobs.get(entry.blobId) ?? new Uint8Array();
    await add(entry.id, { kind: "file", bytes, name: entry.name, place: entry.volumeId });
  }
  const { mail, conversations, interviews = [], pages = [], tables = [], deleted = [] } = opened.content;
  for (const { id, deviceId, name, pieces, sha256: hash } of deleted) {
    const orders = permutations(pieces.map((_, index) => index));
    let bytes: Uint8Array | undefined;
    for (const order of orders) {
      const joined = joinPieces({ pieces }, order);
      if (joined && (await sha256(joined)) === hash) bytes = joined;
    }
    if (bytes) await add(id, { kind: "file", bytes, name, place: deviceId, way: "recovery" });
    else failures.push(`${id} cannot be put together`);
  }
  const addText = (kind: Item["kind"], id: string, place: string, lines: string[]) => {
    items.set(id, { kind, name: id, place, bytes: new TextEncoder().encode(lines.join("\n")) });
  };
  for (const { id, deviceId, from, to, cc, subject, body, headers = [] } of mail) {
    const place = deviceId === INBOX ? id : deviceId;
    addText("mail", id, place, [from, ...to, ...cc, subject, body, ...headers.map((line) => line.join(": "))]);
  }
  for (const { deviceId, messages } of conversations) {
    for (const { id, sender, text } of messages) addText("message", id, deviceId, [sender, text]);
  }
  for (const { deviceId, columns, rows } of tables) {
    const zone = zoneOfTable(opened.content, deviceId);
    for (const { id, cells } of rows) {
      addText("record", id, deviceId ?? id, cells.map((cell, index) => showCell(columns[index], cell, zone)));
      const item = items.get(id);
      if (item) item.way = deviceId === undefined ? "archive search" : "device record";
    }
  }
  for (const { id, title, body } of pages) addText("page", id, id, [title, body]);
  for (const { name, topics, confrontations } of interviews) {
    for (const { id, text } of [...topics, ...confrontations].flatMap((one) => one.statements)) {
      addText("statement", id, id, [name, text]);
    }
    for (const { id } of confrontations.flatMap(({ statements }) => statements)) {
      const item = items.get(id);
      if (item) item.way = "confrontation";
    }
  }
  return { items, openedLocks };
}

/** What the player reads in the item. Of an unreadable file, its bytes as text. */
const textOf = (item: Item | undefined) =>
  item ? (item.pdfText ?? decodeText(item.bytes)) : "";

/** Text files and PDFs are read. In any other file, only the strings tool shows text. */
function showsText({ bytes, pdfText }: Pick<Item, "bytes" | "pdfText">, text: string): boolean {
  if (text === "") return false;
  if (pdfText?.includes(text)) return true;
  if (!bytes.includes(0)) return decodeText(bytes).includes(text);
  return findStrings(bytes).some((found) => found.text.includes(text));
}

/** True when the tool shows the clue. Visual clues are counted elsewhere. */
async function passes(proof: Exclude<Proof, { check: "visual" }>, item: Item) {
  const { bytes } = item;
  switch (proof.check) {
    case "textContains":
      return showsText(item, proof.value);
    case "metadata":
      return (await readMetadata(bytes)).some(
        ({ name, value }) => name === proof.field && value === proof.value,
      );
    case "signature":
      return identify(bytes)?.format === proof.format;
    case "decodes": {
      const { steps, contains, input } = proof;
      if (steps.length === 0 || (input !== undefined && !showsText(item, input))) return false;
      const decoded = decodeSteps(input === undefined ? bytes : new TextEncoder().encode(input), steps);
      return decoded.ok && showsText({ bytes: decoded.value }, contains);
    }
    case "hashDiffers":
      return /^[0-9a-f]{64}$/.test(proof.reference) && (await sha256(bytes)) !== proof.reference;
  }
}

/** Repeats until nothing new appears: files give facts, facts open files, and rules react. */
function reach(
  { devices, rules, interviews = [], requests = [], pages = [], tables = [] }: CasePackage["content"],
  items: Map<string, Item>,
  facts: { id: string; sources: ResolvedSource[] }[],
  { mayFail, sheets }: { mayFail: boolean; sheets: SourceSheet[] },
) {
  const revealedSheets = new Set<string>();
  const revealedInterviews = new Set<string>();
  const revealedRequests = new Set<string>();
  const revealedTables = new Set<string>();
  const heard = new Set<string>();
  const listen = () => {
    for (const { id, startsHidden, topics, confrontations } of interviews) {
      if (startsHidden && !revealedInterviews.has(id)) continue;
      const answered = [
        ...topics.filter(({ needs }) => !needs || holds(needs, state.flags, deeds)),
        ...confrontations.filter(
          ({ statementId, accepts }) =>
            has(statementId) && accepts.some((one) => has(one) && !delivered.has(one)),
        ),
      ];
      for (const { statements } of answered) for (const one of statements) heard.add(one.id);
    }
  };
  const identifiable = () =>
    sheets.filter(
      ({ id, startsHidden, itemId, needsFacts }) =>
        (!startsHidden || revealedSheets.has(id)) &&
        (itemId === undefined || reachedItems.has(itemId)) &&
        needsFacts.every((one) => reachedFacts.has(one)),
    );
  /** The game confirms in groups, so what is known may still wait. */
  const confirmed = () => {
    let done = 0;
    const known = identifiable().length;
    while (done < sheets.length && known - done >= groupSize(sheets.length - done)) {
      done += groupSize(sheets.length - done);
    }
    return done;
  };
  const reachedItems = new Set<string>();
  const reachedFacts = new Set<string>();
  const revealedQuestions = new Set<string>();
  const received = new Set(devices.filter(({ isInitial }) => isInitial).map(({ id }) => id));
  const delivered = new Set<string>();
  const state: RuleState = { firedRuleIds: [], flags: {} };
  const has = (id: string) => reachedItems.has(id);
  const deeds = {
    opened: has,
    evidenceSaved: has,
    // Only evidence goes on the board, and what the investigator receives is not evidence.
    contradicted: (one: string, other: string) => [one, other].every((id) => has(id) && !delivered.has(id)),
    // Every tool opens any file, and none opens a message.
    analyzed: (id: string) => has(id) && items.get(id)?.kind === "file",
    unlocked: (lockId: string) => [...reachedItems].some((id) => items.get(id)?.lock?.id === lockId),
    reportFailed: () => mayFail,
    identified: (count: number) => confirmed() >= count,
    granted: (requestId: string) => {
      const request = requests.find(({ id }) => id === requestId);
      if (!request || (request.startsHidden && !revealedRequests.has(requestId))) return false;
      return request.accepts.filter((id) => has(id) && !delivered.has(id)).length >= request.minimum;
    },
  };
  const progress = () => reachedItems.size + reachedFacts.size + state.firedRuleIds.length;
  let before = -1;
  while (before !== progress()) {
    before = progress();
    listen();
    for (const { id, deviceId, startsHidden, rows } of tables) {
      if (deviceId !== undefined || (startsHidden && !revealedTables.has(id))) continue;
      for (const row of rows) heard.add(row.id);
    }
    for (const { id, isIndexed, address } of pages) {
      if (heard.has(id)) continue;
      const normal = normalizeAddress(address);
      const isWritten = [...reachedItems].some((itemId) =>
        textOf(items.get(itemId)).toLowerCase().includes(normal),
      );
      if (isIndexed || isWritten) heard.add(id);
    }
    const places = new Set([
      ...heard,
      ...received,
      ...delivered,
      ...devices.filter(({ id }) => received.has(id)).flatMap(({ volumeIds }) => volumeIds),
    ]);
    for (const [id, { place, parentId, lock }] of items) {
      const hasParent = parentId === undefined || reachedItems.has(parentId);
      const hasPassword = !lock || reachedFacts.has(lock.passwordFact);
      if (places.has(place) && hasParent && hasPassword) reachedItems.add(id);
    }
    for (const { id, sources } of facts) {
      const isReached = sources.some(
        ({ itemId, needsFacts, isShown }) =>
          isShown && reachedItems.has(itemId) && needsFacts.every((one) => reachedFacts.has(one)),
      );
      if (isReached) reachedFacts.add(id);
    }
    for (const action of fireRules(rules, state, deeds)) {
      if (action.type === "addDevice") received.add(action.deviceId);
      if (action.type === "deliverToInbox") delivered.add(action.messageId);
      if (action.type === "revealQuestion") revealedQuestions.add(action.questionId);
      if (action.type === "revealSheet") revealedSheets.add(action.sheetId);
      if (action.type === "revealRequest") revealedRequests.add(action.requestId);
      if (action.type === "revealTable") revealedTables.add(action.tableId);
      if (action.type === "revealInterview") revealedInterviews.add(action.interviewId);
    }
  }
  return { reachedItems, reachedFacts, revealedQuestions, state, deeds, confirmed: confirmed() };
}

/** How the player finds a clue out. Plain reading is one way among others. */
function waysToFind(item: Item, proof: Proof, isOnInitialDevice: boolean): string[] {
  const ways: string[] = [];
  if (item.lock) ways.push("password");
  else if (item.parentId !== undefined) ways.push("archive");
  if (item.way) ways.push(item.way);
  else if (item.kind !== "file") ways.push(item.kind);
  if (!isOnInitialDevice && !["statement", "page", "record"].includes(item.kind)) ways.push("later arrival");
  if (proof.check === "visual") ways.push("image");
  else if (proof.check !== "textContains") ways.push(proof.check);
  else if (item.pdfText?.includes(proof.value)) return ways.length > 0 ? ways : ["reading"];
  else if (item.kind === "file" && item.bytes.includes(0)) ways.push("strings");
  else if (/\.[ct]sv$/i.test(item.name)) ways.push("table");
  return ways.length > 0 ? ways : ["reading"];
}

/** These ways only ask the player to read. */
const READING = new Set(["reading", "mail", "message", "statement"]);

function targetsOf(condition: Condition): { itemIds: string[]; lockIds: string[] } {
  if ("of" in condition) {
    const parts = condition.of.map(targetsOf);
    return {
      itemIds: parts.flatMap(({ itemIds }) => itemIds),
      lockIds: parts.flatMap(({ lockIds }) => lockIds),
    };
  }
  return {
    itemIds:
      "targetIds" in condition
        ? condition.targetIds
        : "targetId" in condition
          ? [condition.targetId]
          : [],
    lockIds: "lockId" in condition ? [condition.lockId] : [],
  };
}

type ResolvedSource = { itemId: string; needsFacts: string[]; isShown: boolean };

function everyCombination({ when }: SourceEnding): Map<string, Answer>[] {
  let combinations: Map<string, Answer>[] = [new Map<string, Answer>()];
  for (const { questionId, answers } of when) {
    combinations = combinations.flatMap((start) =>
      answers.map((answer) => new Map([...start, [questionId, answer]])),
    );
  }
  return combinations;
}

function secretsOf(source: CaseSource, locks: DeclaredLock[]): string[] {
  const answers = source.questions.flatMap((question) =>
    question.accepted.flat().map((answer) => {
      const label = question.options?.find(({ id }) => id === answer)?.label;
      return label ?? answer;
    }),
  );
  return [...locks.map(({ password }) => password), ...answers]
    .map((text) => normalizePassword(text, "relaxed"))
    .filter((text) => text.length >= SHORTEST_SECRET);
}

export async function verifyCase(source: CaseSource, packed: Uint8Array): Promise<Verification> {
  const failures: string[] = [];
  const warnings: string[] = [];
  const result: Verification = {
    caseId: source.manifest.id,
    clues: { passed: 0, total: 0, visual: 0 },
    facts: { passed: 0, total: source.facts.length },
    locks: { passed: 0, total: 0 },
    questions: { passed: 0, total: source.questions.length },
    endings: { passed: 0, total: source.endings.length },
    hints: { passed: 0, total: source.facts.filter(({ requiredFor }) => requiredFor.length > 0).length },
    variety: 0,
    reactions: { passed: 0, total: source.rules.length },
    sheets: { passed: 0, total: source.sheets?.sheets.length ?? 0 },
    statements: { passed: 0, total: 0 },
    pages: { passed: 0, total: 0 },
    everyday: { passed: 0, total: 0 },
    failures,
    warnings,
  };
  const read = await readPackage(packed);
  if (!read.ok) {
    failures.push(`${read.error.code} ${read.error.detail}`);
    return result;
  }
  const opened = read.value;
  const { content, manifest } = opened;
  const { interviews = [], requests = [], pages = [], tables = [], deleted = [], map, transcripts = [] } = content;

  // 1. IDs. The reader already checked that they are unique and that references exist.
  const locks = declaredLocks(source);
  const ids = [
    ...content.people,
    ...content.devices,
    ...content.volumes,
    ...content.entries,
    ...content.mail,
    ...content.conversations,
    ...content.conversations.flatMap(({ messages }) => messages),
    ...content.conversations.flatMap(({ sharedId }) => (sharedId === undefined ? [] : [{ id: sharedId }])),
    ...content.rules,
    ...content.report.questions,
    ...content.report.questions.flatMap(({ options = [] }) => options),
    ...content.report.endings,
    ...(content.report.groups ?? []),
    ...(content.report.decisions ?? []),
    ...(content.report.decisions ?? []).flatMap(({ options }) => options),
    ...(content.sheets?.sheets ?? []),
    ...(content.sheets?.lists ?? []),
    ...(content.sheets?.lists ?? []).flatMap(({ options }) => options),
    ...deleted,
    ...(map?.places ?? []),
    ...tables,
    ...tables.flatMap(({ rows }) => rows),
    ...pages,
    ...requests,
    ...interviews,
    ...interviews.flatMap(({ topics, confrontations }) => [...topics, ...confrontations]),
    ...interviews.flatMap(statementsOf),
    ...source.facts,
    ...locks,
  ].map(({ id }) => id);
  for (const id of ids) if (!NEUTRAL_ID.test(id)) failures.push(`${id} is not a neutral id`);
  const factIds = new Set(source.facts.map(({ id }) => id));
  if (factIds.size !== source.facts.length) failures.push("repeated fact id");
  if (new Set(locks.map(({ id }) => id)).size !== locks.length) failures.push("repeated lock id");

  // 2. Clues, against the bytes of the package.
  const { items, openedLocks } = await collectItems(opened, locks, failures);
  const initialPlaces = new Set(
    content.devices
      .filter(({ isInitial }) => isInitial)
      .flatMap(({ id, volumeIds }) => [id, ...volumeIds]),
  );
  const ways = new Set<string>();
  let factsOnlyRead = 0;
  const facts: { id: string; sources: ResolvedSource[] }[] = [];
  for (const { id, sources, requiredFor } of source.facts) {
    const resolved: ResolvedSource[] = [];
    let isOnlyRead = false;
    for (const [index, { item, needsFacts, proof }] of sources.entries()) {
      const itemId = await resolveItem(item);
      const found = items.get(itemId);
      const bytes = found?.bytes;
      if (found) {
        const waysHere = waysToFind(found, proof, initialPlaces.has(found.place));
        for (const way of waysHere) ways.add(way);
        if (waysHere.every((way) => READING.has(way))) isOnlyRead = true;
      }
      let isShown = bytes !== undefined;
      if (!bytes) failures.push(`${id} has a source that does not exist`);
      if (proof.check === "visual") {
        result.clues.visual += 1;
      } else {
        result.clues.total += 1;
        isShown = found !== undefined && (await passes(proof, found));
        if (isShown) result.clues.passed += 1;
        else if (bytes) failures.push(`${id} source ${String(index + 1)} does not show in the file`);
      }
      for (const needed of needsFacts) {
        if (!factIds.has(needed)) failures.push(`${id} refers to missing ${needed}`);
      }
      resolved.push({ itemId, needsFacts, isShown });
    }
    if (isOnlyRead) factsOnlyRead += 1;
    if (new Set(resolved.map(({ itemId }) => itemId)).size < 2) {
      warnings.push(`${id} has only one source`);
    }
    for (const questionId of requiredFor) {
      if (!source.questions.some((question) => question.id === questionId)) {
        failures.push(`${id} refers to missing ${questionId}`);
      }
    }
    facts.push({ id, sources: resolved });
  }

  // 3. Reachability.
  const sourceSheets = source.sheets?.sheets ?? [];
  const { reachedItems, reachedFacts, revealedQuestions, state, deeds, confirmed } = reach(
    content,
    items,
    facts,
    { mayFail: false, sheets: sourceSheets },
  );
  // A wrong report may bring more, which nobody must need.
  const afterFailing = reach(content, items, facts, { mayFail: true, sheets: sourceSheets });
  result.sheets.passed = confirmed;
  if (confirmed < sourceSheets.length) failures.push("not every sheet can be confirmed");
  for (const { id, needsFacts } of sourceSheets) {
    for (const needed of needsFacts) {
      if (!factIds.has(needed)) failures.push(`${id} refers to missing ${needed}`);
    }
  }
  const { firedRuleIds } = afterFailing.state;
  for (const { id } of facts) {
    if (reachedFacts.has(id)) result.facts.passed += 1;
    else failures.push(`${id} cannot be reached`);
  }

  for (const { id, deviceId, rows } of tables) {
    if (deviceId === undefined && !rows.some((row) => afterFailing.reachedItems.has(row.id))) {
      failures.push(`${id} is never available`);
    }
  }
  // With every field filled in, a row that matters must be one of the few that are shown.
  const usedIds = new Set(facts.flatMap(({ sources }) => sources.map(({ itemId }) => itemId)));
  for (const table of tables.filter(({ deviceId }) => deviceId === undefined)) {
    const zone = zoneOfTable(content, undefined);
    for (const { id, cells } of table.rows.filter((row) => usedIds.has(row.id))) {
      const filters = cells.map((cell, index) => showCell(table.columns[index], cell, zone));
      if (!findRows(table, filters, zone).rows.some((row) => row.id === id)) {
        failures.push(`${id} is too much like other rows to be found`);
      }
    }
  }
  const transcribed = new Set(transcripts.map(({ itemId }) => itemId));
  for (const [id, { kind, bytes }] of items) {
    const format = kind === "file" ? identify(bytes)?.format : undefined;
    if ((format === "wav" || format === "mp3") && !transcribed.has(id)) {
      failures.push(`${id} is a sound without a transcript`);
    }
  }
  for (const id of transcribed) if (!items.has(id)) failures.push(`transcript of missing ${id}`);
  result.pages.total = pages.length;
  for (const { id, title, isIndexed } of pages) {
    const isFound = !isIndexed || searchPages(pages, title).results.some((one) => one.id === id);
    if (!isFound) failures.push(`${id} is not found by its own title`);
    if (!afterFailing.reachedItems.has(id)) failures.push(`${id} has an address that is not written anywhere`);
    else if (isFound) result.pages.passed += 1;
  }
  const waitsFor = (condition: Condition, requestId: string): boolean =>
    "of" in condition
      ? condition.of.some((part) => waitsFor(part, requestId))
      : condition.type === "requestGranted" && condition.requestId === requestId;
  for (const { id, accepts } of requests) {
    if (accepts.some((itemId) => !items.has(itemId))) {
      failures.push(`${id} accepts evidence that does not exist`);
    }
    if (!deeds.granted(id)) failures.push(`${id} can never be granted`);
    if (!content.rules.some(({ when }) => waitsFor(when, id))) {
      failures.push(`${id} brings nothing when granted`);
    }
  }
  for (const { topics, confrontations } of interviews) {
    for (const { id, accepts } of confrontations) {
      if (accepts.some((itemId) => !items.has(itemId))) {
        failures.push(`${id} accepts evidence that does not exist`);
      }
    }
    for (const { id } of [...topics, ...confrontations].flatMap(({ statements }) => statements)) {
      result.statements.total += 1;
      if (afterFailing.reachedItems.has(id)) result.statements.passed += 1;
      else failures.push(`${id} is never heard`);
    }
  }

  // What keeps the player going: things happen, and not always by reading.
  const lockIds = new Set(locks.map(({ id }) => id));
  for (const { id, when } of content.rules) {
    const targets = targetsOf(when);
    const isKnown =
      targets.itemIds.every((itemId) => items.has(itemId)) &&
      targets.lockIds.every((lockId) => lockIds.has(lockId));
    if (!isKnown) failures.push(`${id} waits for something that does not exist`);
    else if (firedRuleIds.includes(id)) result.reactions.passed += 1;
    else failures.push(`${id} can never fire`);
  }
  // What waits for the player at the start is not an answer to anything they did.
  const atStart: RuleState = { firedRuleIds: [], flags: {} };
  const no = () => false;
  const nothingDone = { opened: no, analyzed: no, unlocked: no, evidenceSaved: no, contradicted: no, reportFailed: no, identified: no, granted: no };
  fireRules(content.rules, atStart, nothingDone);
  const visibleReactions = content.rules.filter(
    ({ id, then }) =>
      state.firedRuleIds.includes(id) &&
      !atStart.firedRuleIds.includes(id) && then.some(({ type }) => type !== "setFlag"),
  ).length;
  const neededReactions = Math.max(1, Math.floor(manifest.estimatedMinutes / MINUTES_PER_REACTION));
  if (visibleReactions < neededReactions) {
    failures.push(
      `too little happens: ${String(visibleReactions)} reactions, needs ${String(neededReactions)}`,
    );
  }
  // Messages and the files attached to them.
  const placeOf = new Map(content.entries.map(({ id, volumeId }) => [id, volumeId]));
  const checkAttachments = (id: string, deviceId: string, attachmentIds: string[]) => {
    const own = content.devices.find((device) => device.id === deviceId)?.volumeIds;
    for (const attachmentId of attachmentIds) {
      if (!items.has(attachmentId)) failures.push(`${id} has an attachment that is not a file`);
      else if (own && !own.includes(placeOf.get(attachmentId) ?? "")) {
        failures.push(`${id} has an attachment on another device`);
      } else if (!own && !afterFailing.reachedItems.has(attachmentId)) {
        failures.push(`${id} has an attachment on a device that never arrives`);
      }
    }
  };
  for (const { id, deviceId, attachmentIds } of content.mail) {
    if (deviceId === INBOX && !afterFailing.reachedItems.has(id)) failures.push(`${id} is never delivered`);
    checkAttachments(id, deviceId, attachmentIds);
  }
  for (const { deviceId, participants, messages } of content.conversations) {
    for (const { id, sender, attachmentIds } of messages) {
      if (!participants.includes(sender)) failures.push(`${id} has a sender outside the conversation`);
      checkAttachments(id, deviceId, attachmentIds);
    }
  }

  result.variety = ways.size;
  if (ways.size < LEAST_VARIETY) {
    failures.push(`too little variety: ${String(ways.size)} ways, needs ${String(LEAST_VARIETY)}`);
  }
  if (factsOnlyRead > source.facts.length / 2) {
    failures.push("more than half of the facts are found by plain reading");
  }

  // 4. Locks.
  result.locks.total = locks.length;
  const isInside = (itemId: string, lockId: string): boolean => {
    const item = items.get(itemId);
    if (!item) return false;
    return item.lock?.id === lockId || isInside(item.parentId ?? "", lockId);
  };
  const people = new Set(content.people.map(({ id }) => id));
  for (const { id, password, isExact, passwordFact, story } of locks) {
    const problems: string[] = [];
    if (!openedLocks.has(id)) problems.push("was not opened");
    if (!reachedFacts.has(passwordFact)) problems.push("has a password that cannot be found");
    const isWritten = [...reachedItems].some((itemId) => textOf(items.get(itemId)).includes(password));
    const factsInside = new Set(
      facts
        .filter(({ sources }) => sources.some(({ itemId }) => isInside(itemId, id)))
        .map((fact) => fact.id),
    );
    problems.push(...storyProblems(story, { people, factsInside, factIds }));
    const givers = [...reachedItems].filter((itemId) =>
      givesPassword(textOf(items.get(itemId)), password),
    );
    if (givers.length > 0) problems.push("has its password written as a password");
    if (isExact && !isWritten) {
      problems.push("needs an exact password that is not written anywhere");
    }
    failures.push(...problems.map((problem) => `${id} ${problem}`));
    if (problems.length === 0) result.locks.passed += 1;
  }

  // 5. A place where people live, and not only clues.
  const originOf = (itemId: string): string => {
    const parentId = items.get(itemId)?.parentId;
    return parentId === undefined ? itemId : originOf(parentId);
  };
  const accepted = await Promise.all(
    source.questions.flatMap(({ acceptedEvidence }) => acceptedEvidence.map(resolveItem)),
  );
  const clues = new Set(
    [
      ...usedIds,
      ...accepted,
      ...requests.flatMap(({ accepts }) => accepts),
      ...interviews.flatMap(({ confrontations }) => confrontations.flatMap(({ accepts }) => accepts)),
      ...content.rules.flatMap(({ when }) => targetsOf(when).itemIds),
    ].map(originOf),
  );
  const everything = belongings(content);
  result.everyday.total = everything.length;
  result.everyday.passed = everything.filter((id) => !clues.has(id)).length;
  if (result.everyday.passed * 2 < result.everyday.total) {
    failures.push(
      `too few everyday things: ${String(result.everyday.passed)} of ${String(result.everyday.total)}`,
    );
  }
  const texts = [...items].flatMap(([id, item]) =>
    item.kind === "file" && item.pdfText === undefined && item.bytes.includes(0)
      ? []
      : [{ id, text: textOf(item) }],
  );
  failures.push(...inconsistencies(content, texts, new Set([...clues, ...usedIds])));

  // 6 and 7. Questions.
  const evidenceFor = new Map<string, string[]>();
  const grade = (given: Map<string, GivenAnswer>, way?: Way) =>
    gradeReport(content.report, given, manifest.kdfIterations, way);
  for (const question of source.questions) {
    const { id, accepted } = question;
    const problems = await questionProblems(question);
    const answers = new Map<string, Answer>();
    for (const answer of accepted) answers.set(canonicalAnswer(question, answer) ?? "", answer);
    for (const answer of answers.values()) {
      const itemIds = evidenceFor.get(id) ?? [];
      const { results } = await grade(new Map([[id, { answer, itemIds }]]));
      if (results.get(id) !== "proven") problems.add("cannot be proven");
    }
    failures.push(...[...problems].map((problem) => `${id} ${problem}`));
    if (problems.size === 0) result.questions.passed += 1;
  }

  async function questionProblems(question: SourceQuestion): Promise<Set<string>> {
    const problems = new Set<string>();
    const acceptedIds = await Promise.all(question.acceptedEvidence.map(resolveItem));
    if (acceptedIds.some((id) => !items.has(id))) {
      problems.add("accepts evidence that does not exist");
    }
    const inbox = content.mail.filter(({ deviceId }) => deviceId === INBOX).map(({ id }) => id);
    if (acceptedIds.some((id) => inbox.includes(id))) {
      problems.add("accepts a message to the investigator, which is not evidence");
    }
    evidenceFor.set(
      question.id,
      acceptedIds.filter((id) => reachedItems.has(id)).slice(0, MAX_EVIDENCE),
    );
    if (question.startsHidden && !revealedQuestions.has(question.id)) problems.add("can never be revealed");
    if (!source.facts.some(({ requiredFor }) => requiredFor.includes(question.id))) {
      problems.add("has no required fact");
    }
    return problems;
  }

  // 8. Endings, through every accepted combination.
  const { decisions = [] } = content.report;
  const mostEvidence = [...evidenceFor.values()].flat().length;
  const usedDecisions = new Set<string>();
  const checkNeeds = ({ path, choices = [], evidence = 0 }: Needs, from: string) => {
    for (const { decisionId, optionId } of choices) {
      usedDecisions.add(decisionId);
      const decision = decisions.find(({ id }) => id === decisionId);
      if (!decision?.options.some(({ id }) => id === optionId)) {
        failures.push(`${from} refers to missing ${decisionId} ${optionId}`);
      }
    }
    if (path && !holds(path, afterFailing.state.flags, afterFailing.deeds)) {
      failures.push(`${from} waits for something that never happens`);
    }
    if (evidence > mostEvidence) failures.push(`${from} needs more evidence than there is`);
  };
  for (const { id, needs, body } of [
    ...source.endings,
    { id: "the default ending", needs: undefined, body: source.defaultEnding },
  ]) {
    if (needs) checkNeeds(needs, id);
    for (const passage of body.passages ?? []) checkNeeds(passage.needs, id);
  }
  for (const { id, appearsWhen } of decisions) {
    if (!usedDecisions.has(id)) failures.push(`${id} changes nothing`);
    if (appearsWhen && !holds(appearsWhen, afterFailing.state.flags, afterFailing.deeds)) {
      failures.push(`${id} never appears`);
    }
  }
  for (const ending of source.endings) {
    const { title, whenProven, whenNotProven } = ending.body;
    const problems = new Set<string>();
    const ownPath = JSON.stringify(ending.needs?.path);
    const way: Way = {
      did: (condition) => JSON.stringify(condition) === ownPath,
      choices: new Map(ending.needs?.choices?.map((one) => [one.decisionId, one.optionId])),
    };
    const needsEvidence = ending.needs?.evidence !== undefined;
    for (const combination of everyCombination(ending)) {
      const answersWith = (hasEvidence: boolean) =>
        new Map(
          [...combination].map(([id, answer]): [string, GivenAnswer] => [
            id,
            { answer, itemIds: hasEvidence ? (evidenceFor.get(id) ?? []) : [] },
          ]),
        );
      const proven = (await grade(answersWith(true), way)).ending;
      const unproven = (await grade(answersWith(false), way)).ending;
      const opens = (one: typeof proven) => one.title === title;
      if (!opens(proven) || (!needsEvidence && !opens(unproven))) problems.add("does not open");
      else if (whenProven !== undefined && !proven.text.startsWith(whenProven)) {
        problems.add("never shows its proven version");
      } else if (!needsEvidence && !unproven.text.startsWith(whenNotProven)) {
        problems.add("never shows its not proven version");
      }
    }
    failures.push(...[...problems].map((problem) => `${ending.id} ${problem}`));
    if (problems.size === 0) result.endings.passed += 1;
  }

  if (!content.report.resolution?.trim()) failures.push("the case has no resolution");

  for (const [index, { items: shown }] of (source.revelations ?? []).entries()) {
    const ids = await Promise.all(shown.map(resolveItem));
    if (ids.some((id) => !reachedItems.has(id))) {
      failures.push(`revelation ${String(index + 1)} points to something that cannot be found`);
    }
  }

  // 9. Hints.
  const secrets = secretsOf(source, locks);
  const { hints } = content;
  for (const { id, requiredFor } of source.facts) {
    if (requiredFor.length === 0) continue;
    const problems = new Set<string>();
    const own = hints.filter(({ factId }) => factId === id);
    if (own.length === 0) problems.add("has no hints");
    for (const { questionId, reachedWhen, texts } of own) {
      if (!requiredFor.includes(questionId)) problems.add(`has a hint for ${questionId}`);
      if (texts.some((text) => text.trim() === "")) problems.add("has an empty hint");
      if (!holds(reachedWhen, state.flags, deeds)) {
        problems.add("has a hint that never counts as reached");
      }
      if (holds(reachedWhen, atStart.flags, nothingDone)) {
        problems.add("has a hint that counts as reached from the start");
      }
      const early = normalizePassword(texts.slice(0, 2).join(" "), "relaxed");
      if (secrets.some((secret) => early.includes(secret))) {
        warnings.push(`${id} may give a password or an answer before the third hint`);
      }
    }
    for (const questionId of requiredFor) {
      const given: GivenHint[] = [];
      for (;;) {
        const next = chooseHint(hints, questionId, no, given);
        if (!next) break;
        given.push({ questionId, factId: next.hint.factId, level: next.level });
      }
      if (own.length > 0 && !given.some(({ factId, level }) => factId === id && level === 3)) {
        problems.add(`has hints that ${questionId} never gets to`);
      }
    }
    failures.push(...[...problems].map((problem) => `${id} ${problem}`));
    if (problems.size === 0) result.hints.passed += 1;
  }
  for (const { factId } of hints) {
    if (!factIds.has(factId)) failures.push(`a hint refers to missing ${factId}`);
  }

  // 10. What can be read without opening the case. IDs were checked above.
  const readable = normalizePassword(`${manifest.title} ${manifest.summary}`, "relaxed");
  if (secrets.some((secret) => readable.includes(secret))) {
    failures.push("manifest contains a password or an answer");
  }
  return result;
}

export function formatSummary(result: Verification, playthrough = "pending"): string {
  const count = ({ passed, total }: Count) => `${String(passed)}/${String(total)}`;
  const { caseId, clues, facts, locks, questions, endings, reactions, failures, warnings } = result;
  return [
    `Case ${caseId}: ${failures.length === 0 ? "PASS" : "FAIL"}`,
    `Clues checked against bytes: ${count(clues)} (visual: ${String(clues.visual)})`,
    `Required facts reachable: ${count(facts)}`,
    `Locks verified: ${count(locks)}`,
    `Questions verified: ${count(questions)}`,
    `Endings verified: ${count(endings)}`,
    `Hints verified: ${count(result.hints)}`,
    `Reactions verified: ${count(reactions)}`,
    ...(result.sheets.total > 0 ? [`Sheets verified: ${count(result.sheets)}`] : []),
    ...(result.statements.total > 0
      ? [`Statements verified: ${count(result.statements)}`]
      : []),
    ...(result.pages.total > 0 ? [`Pages verified: ${count(result.pages)}`] : []),
    `Everyday things: ${count(result.everyday)}`,
    `Ways of finding things out: ${String(result.variety)}`,
    `Blind playthrough: ${playthrough}`,
    `Warnings: ${String(warnings.length)}`,
  ].join("\n");
}
