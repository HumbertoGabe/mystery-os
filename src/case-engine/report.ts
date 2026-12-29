import { decrypt } from "../services/crypto/aes.ts";
import { fromBase64, toBase64 } from "../services/crypto/bytes.ts";
import { canonicalAnswer, combineAnswers, type Answer } from "../services/crypto/canonical.ts";
import { deriveBits } from "../services/crypto/kdf.ts";
import type { QuestionResult } from "./report-types.ts";
import {
  endingBodySchema,
  type Condition,
  type Ending,
  type EndingBody,
  type Needs,
  type Question,
  type Report,
} from "./schemas.ts";

export const MAX_EVIDENCE = 5;

/** `itemIds` are the sources of the attached evidence, without the case ID. */
export type GivenAnswer = { answer?: Answer; itemIds: string[] };

export type Grade = {
  results: Map<string, QuestionResult>;
  ending: { title: string; text: string; isProven: boolean };
};

/** What changes the ending besides the answers. */
export type Way = {
  did: (condition: Condition) => boolean;
  /** By decision, the option that the player chose. */
  choices: ReadonlyMap<string, string>;
};
const noWay: Way = { did: () => false, choices: new Map() };

async function openEnding(
  ending: Ending,
  combination: string,
  iterations: number,
): Promise<EndingBody | null> {
  const wrappingKey = await deriveBits(combination, fromBase64(ending.salt), iterations);
  for (const { iv, data } of ending.wrappedKeys) {
    const key = await decrypt(fromBase64(data), wrappingKey, fromBase64(iv));
    if (!key) continue;
    const body = await decrypt(fromBase64(ending.body.data), key, fromBase64(ending.body.iv));
    if (body) return endingBodySchema.parse(JSON.parse(new TextDecoder().decode(body)));
  }
  return null;
}

type GradedQuestion = { text: string | null; result: QuestionResult; acceptedEvidence: number };

export async function gradeQuestion(
  question: Question,
  { answer, itemIds = [] }: Partial<GivenAnswer>,
  iterations: number,
): Promise<GradedQuestion> {
  const text = canonicalAnswer(question, answer);
  const digest =
    text !== null && toBase64(await deriveBits(text, fromBase64(question.salt), iterations));
  if (digest === false || !question.digests.includes(digest)) {
    return { text, result: "unconfirmed", acceptedEvidence: 0 };
  }
  const attached = new Set(itemIds.slice(0, MAX_EVIDENCE));
  const acceptedEvidence = question.acceptedEvidence.filter((id) => attached.has(id)).length;
  const isProven = acceptedEvidence >= question.minimumEvidence;
  return { text, result: isProven ? "proven" : "unproven", acceptedEvidence };
}

/** Questions that were never revealed must not be in `given`: they count as unanswered. */
export async function gradeReport(
  report: Report,
  given: ReadonlyMap<string, GivenAnswer>,
  iterations: number,
  { did, choices }: Way = noWay,
): Promise<Grade> {
  const results = new Map<string, QuestionResult>();
  const canonical = new Map<string, string | null>();
  let strength = 0;
  for (const question of report.questions) {
    const graded = await gradeQuestion(question, given.get(question.id) ?? {}, iterations);
    canonical.set(question.id, graded.text);
    results.set(question.id, graded.result);
    strength += graded.acceptedEvidence;
  }
  const meets = ({ path, choices: chosen = [], evidence = 0 }: Needs) =>
    (!path || did(path)) &&
    chosen.every(({ decisionId, optionId }) => choices.get(decisionId) === optionId) &&
    strength >= evidence;
  const tell = ({ passages = [] }: EndingBody, text: string) =>
    [text, ...passages.filter(({ needs }) => meets(needs)).map((one) => one.text)].join("\n\n");

  for (const ending of report.endings) {
    if (ending.needs && !meets(ending.needs)) continue;
    const combination = combineAnswers(ending.selectedBy.map((id) => canonical.get(id) ?? null));
    const body = combination !== null && (await openEnding(ending, combination, iterations));
    if (!body) continue;
    const { title, whenProven, whenNotProven } = body;
    const isProven =
      whenProven !== undefined && ending.selectedBy.every((id) => results.get(id) === "proven");
    const text = tell(body, isProven ? whenProven : whenNotProven);
    return { results, ending: { title, text, isProven } };
  }
  const { title, whenNotProven } = report.defaultEnding;
  return { results, ending: { title, text: tell(report.defaultEnding, whenNotProven), isProven: false } };
}
