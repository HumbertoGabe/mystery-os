import { deedsOf, openProgress, type TimeSource } from "../services/evidence/log.ts";
import { readPreferences } from "../services/settings/preferences.ts";
import type { MysteryDatabase } from "../storage/database.ts";
import { holds } from "./rules.ts";
import type { Hint } from "./schemas.ts";

export type HintLevel = 1 | 2 | 3;
export type GivenHint = { questionId: string; factId: string; level: HintLevel };

export type QuestionHints = {
  /** Already given, oldest first. */
  texts: string[];
  /** The third hint is the answer itself. Null when there is nothing new to say. */
  nextLevel: HintLevel | null;
};

/**
 * The next hint for a question: about the first fact, in the author's order, that the player lacks
 * and already has the means to find. Facts of other questions count when this one depends on them.
 */
export function chooseHint(
  hints: Hint[],
  questionId: string,
  isReached: (factId: string) => boolean,
  given: GivenHint[],
): { hint: Hint; level: HintLevel } | null {
  const levelOf = (factId: string) =>
    Math.max(0, ...given.filter((one) => one.factId === factId).map(({ level }) => level));
  // After the third hint the player knows the fact, even if nothing they did shows it.
  const isMissing = (factId: string) => !isReached(factId) && levelOf(factId) < 3;

  const missing = new Map<string, Hint>();
  const visit = (hint: Hint) => {
    if (missing.has(hint.factId) || !isMissing(hint.factId)) return;
    missing.set(hint.factId, hint);
    for (const needed of hint.needsFacts) {
      hints.filter(({ factId }) => factId === needed).forEach(visit);
    }
  };
  hints.filter((hint) => hint.questionId === questionId).forEach(visit);

  const [next] = [...missing.values()]
    .filter(({ needsFacts }) => !needsFacts.some((id) => missing.has(id)))
    .sort((a, b) => a.order - b.order);
  return next ? { hint: next, level: (levelOf(next.factId) + 1) as HintLevel } : null;
}

export interface Hints {
  /** By question. Null when hints are off, the case has none or it is not being investigated. */
  list(caseId: string): Promise<Record<string, QuestionHints> | null>;
  /** Records the hint in the progress. Null when there is nothing new to say. */
  take(caseId: string, questionId: string): Promise<string | null>;
}

export function createHints(db: MysteryDatabase, clock: TimeSource): Hints {
  const transact = <T>(mode: "r" | "rw", work: () => Promise<T>): Promise<T> =>
    db.transaction(mode, db.tables, async () => work());

  async function load(caseId: string) {
    const stored = await db.cases.get(caseId);
    const progress = await db.progress.get(caseId);
    if (!stored || progress?.status !== "active" || stored.content.hints.length === 0) return null;
    if ((await readPreferences(db)).difficulty === "realistic") return null;
    const { hints, report } = stored.content;
    const deeds = await deedsOf(db, progress);
    const isReached = (factId: string) =>
      hints.some((hint) => hint.factId === factId && holds(hint.reachedWhen, progress.flags, deeds));
    const questionIds = report.questions
      .filter(({ id, startsHidden }) => !startsHidden || progress.revealedQuestionIds.includes(id))
      .map(({ id }) => id);
    return {
      questionIds,
      next: (questionId: string) => chooseHint(hints, questionId, isReached, progress.hintsGiven),
      textsFor: (questionId: string) =>
        progress.hintsGiven
          .filter((given) => given.questionId === questionId)
          .flatMap(({ factId, level }) => {
            const text = hints.find((hint) => hint.factId === factId)?.texts[level - 1];
            return text === undefined ? [] : [text];
          }),
    };
  }

  return {
    list: (caseId) =>
      transact("r", async () => {
        const loaded = await load(caseId);
        if (!loaded) return null;
        const { questionIds, next, textsFor } = loaded;
        return Object.fromEntries(
          questionIds.map((id) => [id, { texts: textsFor(id), nextLevel: next(id)?.level ?? null }]),
        );
      }),

    take: (caseId, questionId) =>
      transact("rw", async () => {
        const chosen = (await load(caseId))?.next(questionId);
        if (!chosen) return null;
        const progress = await openProgress(db, clock, caseId);
        if (typeof progress === "string") return null;
        const { hint, level } = chosen;
        progress.hintsGiven.push({ questionId, factId: hint.factId, level });
        await db.progress.put(progress);
        return hint.texts[level - 1] ?? null;
      }),
  };
}
