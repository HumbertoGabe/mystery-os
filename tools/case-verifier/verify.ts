import { gradeReport, MAX_EVIDENCE, type GivenAnswer } from "../../src/case-engine/report.ts";
import { readPackage } from "../../src/case-engine/package.ts";
import type { CasePackage } from "../../src/case-engine/schemas.ts";
import {
  canonicalAnswer,
  normalizePassword,
  type Answer,
} from "../../src/services/crypto/canonical.ts";
import { derivedItemId, sha256 } from "../../src/services/crypto/hash.ts";
import { openLock, readLock } from "../../src/services/crypto/locks.ts";
import { extractZip } from "../../src/services/forensics/archives.ts";
import { readMetadata } from "../../src/services/forensics/metadata.ts";
import { decodeText } from "../../src/shared/text.ts";
import { resolveItem } from "../case-builder/seal.ts";
import type {
  CaseSource,
  Proof,
  SourceContent,
  SourceEnding,
  SourceNode,
  SourceQuestion,
} from "../case-builder/source.ts";

type Count = { passed: number; total: number };

/** Safe to show the player: counts and IDs, never content. */
export type Verification = {
  caseId: string;
  clues: Count & { visual: number };
  facts: Count;
  locks: Count;
  questions: Count;
  endings: Count;
  failures: string[];
  warnings: string[];
};

type DeclaredLock = {
  id: string;
  password: string;
  isExact: boolean;
  passwordFact: string;
};

/** A file the player can get, on a device or out of another file. */
type Item = {
  bytes: Uint8Array;
  isOnInitialDevice: boolean;
  parentId?: string;
  /** Set when the item comes out of a protected file. */
  lock?: DeclaredLock;
};

const NEUTRAL_ID = /^(f|d|dev|vol|p|m|c|r|q|o|e|k|lock)-\d{3,5}(-root)?$/;
/** Shorter texts, such as "7", would be found everywhere. */
const SHORTEST_SECRET = 3;

function declaredLocks(source: CaseSource): DeclaredLock[] {
  const locks: DeclaredLock[] = [];
  const visitContent = (content: SourceContent) => {
    if (typeof content === "string" || content instanceof Uint8Array) return;
    if ("zip" in content) {
      Object.values(content.zip).forEach(visitContent);
      return;
    }
    const { id, password, normalization, passwordFact } = content.lock;
    locks.push({ id, password, passwordFact, isExact: normalization === "exact" });
    visitContent(content.content);
  };
  const visitNode = (node: SourceNode) => {
    if ("children" in node) node.children.forEach(visitNode);
    else visitContent(node.content);
  };
  for (const { volumes } of source.devices) {
    for (const { children } of volumes) children.forEach(visitNode);
  }
  return locks;
}

/** Every file of the package and everything that comes out of them, with the game's own services. */
async function collectItems(opened: CasePackage, locks: DeclaredLock[], failures: string[]) {
  const items = new Map<string, Item>();
  const openedLocks = new Set<string>();
  const lockById = new Map(locks.map((lock) => [lock.id, lock]));

  const add = async (id: string, item: Item): Promise<void> => {
    items.set(id, item);
    const { bytes, isOnInitialDevice } = item;
    const archive = extractZip(bytes);
    if (archive.ok) {
      for (const { path, bytes: inner } of archive.value) {
        const childId = await derivedItemId(id, "extract", path);
        await add(childId, { bytes: inner, isOnInitialDevice, parentId: id });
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
    await add(childId, { bytes: content.bytes, isOnInitialDevice, parentId: id, lock });
  };

  const { devices, entries } = opened.content;
  const initialVolumes = new Set(
    devices.filter(({ isInitial }) => isInitial).flatMap(({ volumeIds }) => volumeIds),
  );
  for (const entry of entries) {
    if (entry.kind !== "file") continue;
    const bytes = opened.blobs.get(entry.blobId) ?? new Uint8Array();
    await add(entry.id, { bytes, isOnInitialDevice: initialVolumes.has(entry.volumeId) });
  }
  return { items, openedLocks };
}

/** True when the tool shows the clue. Visual clues are counted elsewhere. */
async function passes(proof: Exclude<Proof, { check: "visual" }>, bytes: Uint8Array) {
  switch (proof.check) {
    case "textContains":
      return proof.value !== "" && decodeText(bytes).includes(proof.value);
    case "metadata":
      return (await readMetadata(bytes)).some(
        ({ name, value }) => name === proof.field && value === proof.value,
      );
    case "hashDiffers":
      return /^[0-9a-f]{64}$/.test(proof.reference) && (await sha256(bytes)) !== proof.reference;
  }
}

/** Repeats until nothing new appears: files give facts, and facts open files. */
function reach(items: Map<string, Item>, facts: { id: string; sources: ResolvedSource[] }[]) {
  const reachedItems = new Set<string>();
  const reachedFacts = new Set<string>();
  let size = -1;
  while (size !== reachedItems.size + reachedFacts.size) {
    size = reachedItems.size + reachedFacts.size;
    for (const [id, { isOnInitialDevice, parentId, lock }] of items) {
      const hasParent = parentId === undefined || reachedItems.has(parentId);
      const hasPassword = !lock || reachedFacts.has(lock.passwordFact);
      if (isOnInitialDevice && hasParent && hasPassword) reachedItems.add(id);
    }
    for (const { id, sources } of facts) {
      const isReached = sources.some(
        ({ itemId, needsFacts, isShown }) =>
          isShown && reachedItems.has(itemId) && needsFacts.every((one) => reachedFacts.has(one)),
      );
      if (isReached) reachedFacts.add(id);
    }
  }
  return { reachedItems, reachedFacts };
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
    ...content.rules,
    ...content.report.questions,
    ...content.report.questions.flatMap(({ options = [] }) => options),
    ...content.report.endings,
    ...source.facts,
    ...locks,
  ].map(({ id }) => id);
  for (const id of ids) if (!NEUTRAL_ID.test(id)) failures.push(`${id} is not a neutral id`);
  const factIds = new Set(source.facts.map(({ id }) => id));
  if (factIds.size !== source.facts.length) failures.push("repeated fact id");
  if (new Set(locks.map(({ id }) => id)).size !== locks.length) failures.push("repeated lock id");

  // 2. Clues, against the bytes of the package.
  const { items, openedLocks } = await collectItems(opened, locks, failures);
  const facts: { id: string; sources: ResolvedSource[] }[] = [];
  for (const { id, sources, requiredFor } of source.facts) {
    const resolved: ResolvedSource[] = [];
    for (const [index, { item, needsFacts, proof }] of sources.entries()) {
      const itemId = await resolveItem(item);
      const bytes = items.get(itemId)?.bytes;
      let isShown = bytes !== undefined;
      if (!bytes) failures.push(`${id} has a source that does not exist`);
      if (proof.check === "visual") {
        result.clues.visual += 1;
      } else {
        result.clues.total += 1;
        isShown = bytes !== undefined && (await passes(proof, bytes));
        if (isShown) result.clues.passed += 1;
        else if (bytes) failures.push(`${id} source ${String(index + 1)} does not show in the file`);
      }
      for (const needed of needsFacts) {
        if (!factIds.has(needed)) failures.push(`${id} refers to missing ${needed}`);
      }
      resolved.push({ itemId, needsFacts, isShown });
    }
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
  const { reachedItems, reachedFacts } = reach(items, facts);
  for (const { id } of facts) {
    if (reachedFacts.has(id)) result.facts.passed += 1;
    else failures.push(`${id} cannot be reached`);
  }

  // 4. Locks.
  result.locks.total = locks.length;
  for (const { id, password, isExact, passwordFact } of locks) {
    const problems: string[] = [];
    if (!openedLocks.has(id)) problems.push("was not opened");
    if (!reachedFacts.has(passwordFact)) problems.push("has a password that cannot be found");
    const isWritten = [...reachedItems].some((itemId) => {
      const bytes = items.get(itemId)?.bytes;
      return bytes !== undefined && decodeText(bytes).includes(password);
    });
    if (isExact && !isWritten) {
      problems.push("needs an exact password that is not written anywhere");
    }
    failures.push(...problems.map((problem) => `${id} ${problem}`));
    if (problems.length === 0) result.locks.passed += 1;
  }

  // 6 and 7. Questions.
  const evidenceFor = new Map<string, string[]>();
  const grade = (given: Map<string, GivenAnswer>) =>
    gradeReport(content.report, given, manifest.kdfIterations);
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
    evidenceFor.set(
      question.id,
      acceptedIds.filter((id) => reachedItems.has(id)).slice(0, MAX_EVIDENCE),
    );
    // Rules that reveal questions arrive in M8.
    if (question.startsHidden) problems.add("can never be revealed");
    if (!source.facts.some(({ requiredFor }) => requiredFor.includes(question.id))) {
      problems.add("has no required fact");
    }
    return problems;
  }

  // 8. Endings, through every accepted combination.
  for (const ending of source.endings) {
    const { title, whenProven, whenNotProven } = ending.body;
    const problems = new Set<string>();
    for (const combination of everyCombination(ending)) {
      const answersWith = (hasEvidence: boolean) =>
        new Map(
          [...combination].map(([id, answer]): [string, GivenAnswer] => [
            id,
            { answer, itemIds: hasEvidence ? (evidenceFor.get(id) ?? []) : [] },
          ]),
        );
      const proven = (await grade(answersWith(true))).ending;
      const unproven = (await grade(answersWith(false))).ending;
      if (proven.title !== title || unproven.title !== title) problems.add("does not open");
      else if (whenProven !== undefined && proven.text !== whenProven) {
        problems.add("never shows its proven version");
      } else if (unproven.text !== whenNotProven) {
        problems.add("never shows its not proven version");
      }
    }
    failures.push(...[...problems].map((problem) => `${ending.id} ${problem}`));
    if (problems.size === 0) result.endings.passed += 1;
  }

  // 10. What can be read without opening the case. IDs were checked above.
  const readable = normalizePassword(`${manifest.title} ${manifest.summary}`, "relaxed");
  if (secretsOf(source, locks).some((secret) => readable.includes(secret))) {
    failures.push("manifest contains a password or an answer");
  }
  return result;
}

export function formatSummary(result: Verification, playthrough = "pending"): string {
  const count = ({ passed, total }: Count) => `${String(passed)}/${String(total)}`;
  const { caseId, clues, facts, locks, questions, endings, failures, warnings } = result;
  return [
    `Case ${caseId}: ${failures.length === 0 ? "PASS" : "FAIL"}`,
    `Clues checked against bytes: ${count(clues)} (visual: ${String(clues.visual)})`,
    `Required facts reachable: ${count(facts)}`,
    `Locks verified: ${count(locks)}`,
    `Questions verified: ${count(questions)}`,
    `Endings verified: ${count(endings)}`,
    `Blind playthrough: ${playthrough}`,
    `Warnings: ${String(warnings.length)}`,
  ].join("\n");
}
