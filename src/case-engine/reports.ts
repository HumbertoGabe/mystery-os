import {
  custodyOf,
  deedsOf,
  deviceOf,
  findRecord,
  openProgress,
  react,
  record,
  type TimeSource,
} from "../services/evidence/log.ts";
import type { CustodyLine, EvidenceItem } from "../services/evidence/types.ts";
import { readPreferences } from "../services/settings/preferences.ts";
import type { Result } from "../services/vfs/types.ts";
import { canonicalAnswer } from "../services/crypto/canonical.ts";
import type { CaseProgress, MysteryDatabase, StoredCase } from "../storage/database.ts";
import { countInterruptions } from "./interviews.ts";
import { placeName } from "./places.ts";
import { countDenied } from "./requests.ts";
import { gradeQuestion, gradeReport, MAX_EVIDENCE, type GivenAnswer, type Way } from "./report.ts";
import { holds } from "./rules.ts";
import type {
  ClosedReport,
  RevealedSource,
  StoredAnswer,
  VisibleDecision,
  VisibleGroup,
  VisibleQuestion,
} from "./report-types.ts";
import type { Question, Revelation } from "./schemas.ts";

export type ReportDraft = {
  title: string;
  questions: VisibleQuestion[];
  answers: StoredAnswer[];
  /** Only the ones whose questions are all visible. */
  groups: VisibleGroup[];
  /** The answer to each one is in `answers`, under its ID. */
  decisions: VisibleDecision[];
  /** Cases from before it existed only have an ending to show. */
  hasResolution: boolean;
};

/** After `NOT_CONFIRMED` the case is still open: the player tries again or gives up. */
export type ReportErrorCode = "CASE_NOT_OPEN" | "CASE_CLOSED" | "NOT_CONFIRMED";
export type ReportError = {
  code: ReportErrorCode;
  /** How many visible questions are not proven. Only the relaxed mode tells. */
  unconfirmed?: number;
};

export interface Reports {
  /** Null when the case is not being investigated. */
  draft(caseId: string): Promise<ReportDraft | null>;
  saveAnswer(answer: StoredAnswer): Promise<void>;
  /**
   * Grades the report. It closes the case, and gives the resolution, when everything is proven or
   * with `isFinal`, which is how the player gives up.
   */
  submit(
    caseId: string,
    options?: { isFinal?: boolean },
  ): Promise<Result<ClosedReport, ReportError>>;
  /** Whether the whole group holds, and nothing else. Null when it cannot be checked now. */
  checkGroup(caseId: string, groupId: string): Promise<boolean | null>;
  /** Whether `reopen` would work. */
  canReopen(caseId: string): Promise<boolean>;
  /** Only a case that closed unproven and never showed a resolution. */
  reopen(caseId: string): Promise<boolean>;
  /** Newest first. */
  closed(): Promise<ClosedReport[]>;
}

/** Leaves out everything that could tell the player what is accepted. */
function visible({ id, text, type, options, precision, timeZone }: Question): VisibleQuestion {
  return {
    id,
    text,
    type,
    ...(options && { options }),
    ...(precision && { precision }),
    ...(timeZone !== undefined && { timeZone }),
  };
}

type Given = { answers: StoredAnswer[]; evidenceById: ReadonlyMap<string, EvidenceItem> };

const attachedTo = ({ answers, evidenceById }: Given, questionId: string): EvidenceItem[] =>
  (answers.find((one) => one.questionId === questionId)?.evidenceIds ?? [])
    .flatMap((id) => evidenceById.get(id) ?? [])
    .slice(0, MAX_EVIDENCE);

/** What a check of the group would look at. */
function groupNow(questions: Question[], given: Given) {
  const answers = questions.map((question) =>
    canonicalAnswer(question, given.answers.find((one) => one.questionId === question.id)?.answer),
  );
  const attached = questions.map(({ id }) =>
    attachedTo(given, id).map(({ source }) => source.itemId),
  );
  return {
    answers: answers.map((answer) => answer ?? ""),
    itemIds: [...new Set(attached.flat())],
    isComplete: !answers.includes(null) && attached.every((ids) => ids.length > 0),
  };
}

function groupState(
  { groupChecks }: CaseProgress,
  groupId: string,
  { answers, itemIds, isComplete }: ReturnType<typeof groupNow>,
): VisibleGroup["state"] {
  const last = groupChecks?.[groupId];
  if (last?.isConfirmed) return "confirmed";
  if (!isComplete) return "incomplete";
  const isRetry =
    !last ||
    (answers.some((answer, index) => answer !== last.answers[index]) &&
      itemIds.some((id) => !last.itemIds.includes(id)));
  return isRetry ? "ready" : "unchanged";
}

class ReportFailure extends Error {
  readonly detail: ReportError;

  constructor(code: ReportErrorCode, unconfirmed?: number) {
    super(code);
    this.detail = { code, ...(unconfirmed !== undefined && { unconfirmed }) };
  }
}

/** Closed unproven, and never showed a resolution. Runs inside the caller's transaction. */
export async function isReopenable(db: MysteryDatabase, caseId: string): Promise<boolean> {
  if ((await db.progress.get(caseId))?.status !== "closed") return false;
  const all = await db.reports.where("caseId").equals(caseId).sortBy("submittedAt");
  const last = all.at(-1);
  return (
    last !== undefined &&
    last.resolution === undefined &&
    (last.hiddenQuestions > 0 || last.questions.some(({ result }) => result !== "proven"))
  );
}

export function createReports(db: MysteryDatabase, clock: TimeSource): Reports {
  const transact = <T>(mode: "r" | "rw", work: () => Promise<T>): Promise<T> =>
    db.transaction(mode, db.tables, async () => work());

  async function load(caseId: string) {
    const stored = await db.cases.get(caseId);
    const progress = await db.progress.get(caseId);
    if (!stored || !progress) throw new ReportFailure("CASE_NOT_OPEN");
    if (progress.status === "closed") throw new ReportFailure("CASE_CLOSED");
    const all = stored.content.report.questions;
    const revealed = all.filter(
      ({ id, startsHidden }) => !startsHidden || progress.revealedQuestionIds.includes(id),
    );
    const evidence = await db.evidence.where("caseId").equals(caseId).toArray();
    const deeds = await deedsOf(db, progress);
    const did: Way["did"] = (condition) => holds(condition, progress.flags, deeds);
    return {
      stored,
      progress,
      did,
      groups: groupsOf(stored, revealed),
      decisions: (stored.content.report.decisions ?? []).filter(
        ({ appearsWhen }) => !appearsWhen || did(appearsWhen),
      ),
      revealed,
      hiddenQuestions: all.length - revealed.length,
      answers: await db.answers.where("caseId").equals(caseId).toArray(),
      evidenceById: new Map(evidence.map((item) => [item.id, item])),
    };
  }

  const groupsOf = ({ content }: StoredCase, revealed: Question[]) =>
    (content.report.groups ?? []).flatMap(({ id, questionIds }) => {
      const questions = revealed.filter((one) => questionIds.includes(one.id));
      return questions.length === questionIds.length ? [{ id, questions }] : [];
    });

  /** Inside a transaction. */
  async function reveal(caseId: string, { text, sources }: Revelation) {
    const revealed: RevealedSource[] = [];
    const stored = await db.cases.get(caseId);
    for (const { itemId, originId, name } of sources) {
      const deviceId = stored && findRecord(stored, originId)?.deviceId;
      const deviceName =
        (stored && placeName(stored.content, deviceId)) ??
        (await deviceOf(db, caseId, originId))?.name;
      const saved = await db.evidence
        .where("[caseId+source.itemId]")
        .equals([caseId, itemId])
        .first();
      revealed.push({
        name,
        deviceName: deviceName ?? "",
        ...(saved && { evidenceNumber: saved.number }),
      });
    }
    return { text, sources: revealed };
  }

  async function attempt<T>(work: () => Promise<T>): Promise<Result<T, ReportError>> {
    try {
      return { ok: true, value: await work() };
    } catch (error) {
      if (error instanceof ReportFailure) return { ok: false, error: error.detail };
      throw error;
    }
  }

  return {
    draft: async (caseId) => {
      const loaded = await attempt(() => transact("r", () => load(caseId)));
      if (!loaded.ok) return null;
      const { stored, revealed, answers, progress, groups, decisions } = loaded.value;
      return {
        title: stored.manifest.title,
        questions: revealed.map(visible),
        answers,
        groups: groups.map(({ id, questions }) => ({
          id,
          questionIds: questions.map((one) => one.id),
          state: groupState(progress, id, groupNow(questions, loaded.value)),
        })),
        decisions: decisions.map(({ id, kind, text, options }) => ({ id, kind, text, options })),
        hasResolution: stored.content.report.resolution !== undefined,
      };
    },

    saveAnswer: (answer) =>
      transact("rw", async () => {
        const progress = await db.progress.get(answer.caseId);
        if (progress?.status !== "active") return;
        const groups = (await db.cases.get(answer.caseId))?.content.report.groups ?? [];
        const isSettled = groups.some(
          ({ id, questionIds }) =>
            progress.groupChecks?.[id]?.isConfirmed && questionIds.includes(answer.questionId),
        );
        if (!isSettled) await db.answers.put(answer);
      }),

    checkGroup: async (caseId, groupId) => {
      const loaded = await attempt(() => transact("r", () => load(caseId)));
      if (!loaded.ok) return null;
      const { stored, progress, groups, answers } = loaded.value;
      const questions = groups.find(({ id }) => id === groupId)?.questions;
      if (!questions) return null;
      const now = groupNow(questions, loaded.value);
      if (groupState(progress, groupId, now) !== "ready") return null;
      let isConfirmed = true;
      for (const question of questions) {
        const answer = answers.find(({ questionId }) => questionId === question.id)?.answer;
        const itemIds = attachedTo(loaded.value, question.id).map(({ source }) => source.itemId);
        const { result } = await gradeQuestion(
          question,
          { itemIds, ...(answer !== undefined && { answer }) },
          stored.manifest.kdfIterations,
        );
        isConfirmed &&= result === "proven";
      }
      return transact("rw", async () => {
        const current = await openProgress(db, clock, caseId);
        if (typeof current === "string") return null;
        const before = current.groupChecks?.[groupId]?.itemIds ?? [];
        current.groupChecks = {
          ...current.groupChecks,
          [groupId]: {
            isConfirmed,
            answers: now.answers,
            itemIds: [...new Set([...before, ...now.itemIds])],
          },
        };
        await db.progress.put(current);
        return isConfirmed;
      });
    },

    submit: (caseId, { isFinal = false } = {}) =>
      attempt(async () => {
        const loaded = await transact("r", () => load(caseId));
        const { stored, revealed, hiddenQuestions, answers, did, decisions } = loaded;
        const answerTo = new Map(answers.map((answer) => [answer.questionId, answer]));
        const evidenceOf = new Map(revealed.map(({ id }) => [id, attachedTo(loaded, id)]));
        const chosen = decisions.map((decision) => ({
          decision,
          option: decision.options.find(({ id }) => id === answerTo.get(decision.id)?.answer),
        }));
        const choices = new Map(
          chosen.flatMap(({ decision, option }) => (option ? [[decision.id, option.id]] : [])),
        );
        const given = new Map<string, GivenAnswer>(
          revealed.map(({ id }) => {
            const answer = answerTo.get(id)?.answer;
            const itemIds = (evidenceOf.get(id) ?? []).map(({ source }) => source.itemId);
            return [id, { itemIds, ...(answer !== undefined && { answer }) }];
          }),
        );
        const { manifest, content } = stored;
        const { results, ending } = await gradeReport(
          content.report,
          given,
          manifest.kdfIterations,
          { did, choices },
        );
        const { difficulty } = await readPreferences(db);
        const isConfirmed = [...results.values()].every((result) => result === "proven");
        if (!isConfirmed && !isFinal) {
          await transact("rw", async () => {
            const progress = await openProgress(db, clock, caseId);
            if (typeof progress === "string") throw new ReportFailure(progress);
            progress.failedAttempts = (progress.failedAttempts ?? 0) + 1;
            await react(db, progress);
          });
          const unconfirmed = revealed.filter(({ id }) => results.get(id) !== "proven").length;
          throw new ReportFailure(
            "NOT_CONFIRMED",
            difficulty === "relaxed" ? unconfirmed : undefined,
          );
        }

        return transact("rw", async () => {
          const progress = await openProgress(db, clock, caseId);
          if (typeof progress === "string") throw new ReportFailure(progress);
          const attached = new Map(
            [...evidenceOf.values()].flat().map((evidence) => [evidence.id, evidence]),
          );
          for (const { source } of attached.values()) {
            await record(db, progress, source.itemId, "reported");
          }
          const method = new Map<number, CustodyLine>();
          for (const evidence of attached.values()) {
            const { log } = await custodyOf(db, evidence);
            for (const line of log) method.set(line.sequence, line);
          }
          const revelations: NonNullable<ClosedReport["revelations"]> = [];
          for (const one of content.report.revelations ?? []) {
            revelations.push(await reveal(caseId, one));
          }
          const report: ClosedReport = {
            id: crypto.randomUUID(),
            caseId,
            title: manifest.title,
            version: manifest.version,
            startsAt: content.briefing.startsAt,
            timeZone: content.briefing.timeZone,
            submittedAt: new Date().toISOString(),
            investigationMs: progress.investigationMs,
            questions: revealed.map((question) => {
              const { answer, explanation = "" } = answerTo.get(question.id) ?? {};
              return {
                question: visible(question),
                explanation,
                result: results.get(question.id) ?? "unconfirmed",
                evidence: (evidenceOf.get(question.id) ?? []).map(
                  ({ number, title, sha256, findings, crops }) => ({
                    number,
                    title,
                    findings,
                    ...(sha256 !== undefined && { sha256 }),
                    ...(crops && { crops }),
                  }),
                ),
                ...(answer !== undefined && { answer }),
              };
            }),
            ...(chosen.length > 0 && {
              decisions: chosen.map(({ decision: { text }, option }) => ({
                text,
                ...(option && { choice: option.label }),
              })),
            }),
            hiddenQuestions,
            hintsUsed: progress.hintsGiven.length,
            difficulty,
            failedAttempts: progress.failedAttempts ?? 0,
            interruptedInterviews: countInterruptions(progress),
            deniedRequests: countDenied(progress),
            method: [...method.values()].sort((a, b) => a.sequence - b.sequence),
            ending,
            ...(content.report.resolution !== undefined && {
              resolution: content.report.resolution,
            }),
            ...(revelations.length > 0 && { revelations }),
          };
          await db.reports.add(report);
          await db.progress.put({ ...progress, status: "closed" });
          return report;
        });
      }),

    canReopen: (caseId) => transact("r", () => isReopenable(db, caseId)),

    reopen: (caseId) =>
      transact("rw", async () => {
        if (!(await isReopenable(db, caseId))) return false;
        await db.progress.update(caseId, { status: "active" });
        return true;
      }),

    closed: async () =>
      (await db.reports.toArray()).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
  };
}
