import { decrypt } from "../services/crypto/aes.ts";
import { fromBase64, toBase64 } from "../services/crypto/bytes.ts";
import { canonicalAnswer, combineAnswers, type Answer } from "../services/crypto/canonical.ts";
import { deriveBits } from "../services/crypto/kdf.ts";
import type { QuestionResult } from "./report-types.ts";
import { endingBodySchema, type Ending, type EndingBody, type Report } from "./schemas.ts";

export const MAX_EVIDENCE = 5;

/** `itemIds` are the sources of the attached evidence, without the case ID. */
export type GivenAnswer = { answer?: Answer; itemIds: string[] };

export type Grade = {
  results: Map<string, QuestionResult>;
  ending: { title: string; text: string; isProven: boolean };
};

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

/** Questions that were never revealed must not be in `given`: they count as unanswered. */
export async function gradeReport(
  report: Report,
  given: ReadonlyMap<string, GivenAnswer>,
  iterations: number,
): Promise<Grade> {
  const results = new Map<string, QuestionResult>();
  const canonical = new Map<string, string | null>();
  for (const question of report.questions) {
    const { answer, itemIds = [] } = given.get(question.id) ?? {};
    const text = canonicalAnswer(question, answer);
    canonical.set(question.id, text);
    const digest =
      text !== null && toBase64(await deriveBits(text, fromBase64(question.salt), iterations));
    if (digest === false || !question.digests.includes(digest)) {
      results.set(question.id, "unconfirmed");
      continue;
    }
    const attached = new Set(itemIds.slice(0, MAX_EVIDENCE));
    const accepted = question.acceptedEvidence.filter((id) => attached.has(id));
    results.set(
      question.id,
      accepted.length >= question.minimumEvidence ? "proven" : "unproven",
    );
  }

  for (const ending of report.endings) {
    const combination = combineAnswers(ending.selectedBy.map((id) => canonical.get(id) ?? null));
    const body = combination !== null && (await openEnding(ending, combination, iterations));
    if (!body) continue;
    const { title, whenProven, whenNotProven } = body;
    const isProven =
      whenProven !== undefined && ending.selectedBy.every((id) => results.get(id) === "proven");
    return { results, ending: { title, text: isProven ? whenProven : whenNotProven, isProven } };
  }
  const { title, whenNotProven } = report.defaultEnding;
  return { results, ending: { title, text: whenNotProven, isProven: false } };
}
