import { zipSync } from "fflate";
import type { Ending, Question, Sealed, Sheet, SheetList } from "../../src/case-engine/schemas.ts";
import { encrypt, IV_BYTES, KEY_BYTES } from "../../src/services/crypto/aes.ts";
import { toBase64 } from "../../src/services/crypto/bytes.ts";
import { canonicalAnswer, combineAnswers } from "../../src/services/crypto/canonical.ts";
import { derivedItemId } from "../../src/services/crypto/hash.ts";
import { deriveBits, SALT_BYTES } from "../../src/services/crypto/kdf.ts";
import { createLock } from "../../src/services/crypto/locks.ts";
import type { SourceContent, SourceEnding, SourceItem, SourceQuestion, SourceSheet } from "./source.ts";

export type Sealing = { random: (length: number) => Uint8Array; iterations: number };

const encode = (text: string) => new TextEncoder().encode(text);

export async function contentBytes(content: SourceContent, sealing: Sealing): Promise<Uint8Array> {
  if (typeof content === "string") return encode(content);
  if (content instanceof Uint8Array) return content;
  if ("zip" in content) {
    const files: Record<string, Uint8Array> = {};
    for (const [path, inner] of Object.entries(content.zip)) {
      files[path] = await contentBytes(inner, sealing);
    }
    return zipSync(files, { mtime: "1980-01-01T12:00:00" });
  }
  const { lock, name } = content;
  return createLock(
    { name, bytes: await contentBytes(content.content, sealing) },
    {
      lockId: lock.id,
      password: lock.password,
      normalization: lock.normalization ?? "relaxed",
      ...sealing,
    },
  );
}

export async function resolveItem(item: SourceItem): Promise<string> {
  if (typeof item === "string") return item;
  return "path" in item
    ? derivedItemId(await resolveItem(item.extractedFrom), "extract", item.path)
    : derivedItemId(await resolveItem(item.decryptedFrom), "decrypt");
}

function canonical(question: SourceQuestion, answer: SourceQuestion["accepted"][number]): string {
  const text = canonicalAnswer(question, answer);
  if (text === null) throw new Error(`Invalid case: ${question.id} has an unusable answer`);
  return text;
}

export async function sealQuestion(
  source: SourceQuestion,
  { random, iterations }: Sealing,
): Promise<Question> {
  const { accepted, acceptedEvidence, startsHidden = false, ...rest } = source;
  const salt = random(SALT_BYTES);
  const texts = new Set(accepted.map((answer) => canonical(source, answer)));
  const digests = [];
  for (const text of texts) digests.push(toBase64(await deriveBits(text, salt, iterations)));
  return {
    ...rest,
    startsHidden,
    salt: toBase64(salt),
    digests,
    acceptedEvidence: await Promise.all(acceptedEvidence.map(resolveItem)),
  };
}

export async function sealSheet(
  { id, title, itemId, focus, answers, startsHidden = false }: SourceSheet,
  lists: SheetList[],
  { random, iterations }: Sealing,
): Promise<Sheet> {
  const isKnown =
    answers.length === lists.length &&
    lists.every(({ options }, index) => options.some(({ id }) => id === answers[index]));
  if (!isKnown) throw new Error(`Invalid case: ${id} has an unusable answer`);
  const salt = random(SALT_BYTES);
  const digest = await deriveBits(combineAnswers(answers) ?? "", salt, iterations);
  return {
    id,
    title,
    ...(itemId !== undefined && { itemId }),
    ...(focus && { focus }),
    startsHidden,
    salt: toBase64(salt),
    digest: toBase64(digest),
  };
}

export async function sealEnding(
  { id, when, body }: SourceEnding,
  questions: SourceQuestion[],
  { random, iterations }: Sealing,
): Promise<Ending> {
  const seal = async (data: Uint8Array, key: Uint8Array): Promise<Sealed> => {
    const iv = random(IV_BYTES);
    return { iv: toBase64(iv), data: toBase64(await encrypt(data, key, iv)) };
  };

  let combinations: string[][] = [[]];
  for (const { questionId, answers } of when) {
    const question = questions.find((candidate) => candidate.id === questionId);
    if (!question) throw new Error(`Invalid case: ${id} refers to missing ${questionId}`);
    const texts = [...new Set(answers.map((answer) => canonical(question, answer)))];
    combinations = combinations.flatMap((start) => texts.map((text) => [...start, text]));
  }

  const key = random(KEY_BYTES);
  const salt = random(SALT_BYTES);
  const wrappedKeys: Sealed[] = [];
  for (const combination of combinations) {
    const text = combineAnswers(combination) ?? "";
    wrappedKeys.push(await seal(key, await deriveBits(text, salt, iterations)));
  }
  return {
    id,
    selectedBy: when.map(({ questionId }) => questionId),
    salt: toBase64(salt),
    wrappedKeys,
    body: await seal(encode(JSON.stringify(body)), key),
  };
}
