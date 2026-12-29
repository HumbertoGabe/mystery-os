import {
  custodyOf,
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
import type { MysteryDatabase } from "../storage/database.ts";
import { countInterruptions } from "./interviews.ts";
import { placeName } from "./places.ts";
import { countDenied } from "./requests.ts";
import { gradeReport, MAX_EVIDENCE, type GivenAnswer } from "./report.ts";
import type {
  ClosedReport,
  RevealedSource,
  StoredAnswer,
  VisibleQuestion,
} from "./report-types.ts";
import type { Question, Revelation } from "./schemas.ts";

export type ReportDraft = {
  title: string;
  questions: VisibleQuestion[];
  answers: StoredAnswer[];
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
  submit(caseId: string, options?: { isFinal?: boolean }): Promise<Result<ClosedReport, ReportError>>;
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
    return {
      stored,
      revealed,
      hiddenQuestions: all.length - revealed.length,
      answers: await db.answers.where("caseId").equals(caseId).toArray(),
      evidenceById: new Map(evidence.map((item) => [item.id, item])),
    };
  }

  /** Inside a transaction. */
  async function reveal(caseId: string, { text, sources }: Revelation) {
    const revealed: RevealedSource[] = [];
    const stored = await db.cases.get(caseId);
    for (const { itemId, originId, name } of sources) {
      const deviceId = stored && findRecord(stored, originId)?.deviceId;
      const deviceName =
        (stored && placeName(stored.content, deviceId)) ??
        (await deviceOf(db, caseId, originId))?.name;
      const saved = await db.evidence.where("[caseId+source.itemId]").equals([caseId, itemId]).first();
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
      const { stored, revealed, answers } = loaded.value;
      return {
        title: stored.manifest.title,
        questions: revealed.map(visible),
        answers,
        hasResolution: stored.content.report.resolution !== undefined,
      };
    },

    saveAnswer: (answer) =>
      transact("rw", async () => {
        const progress = await db.progress.get(answer.caseId);
        if (progress?.status === "active") await db.answers.put(answer);
      }),

    submit: (caseId, { isFinal = false } = {}) =>
      attempt(async () => {
        const loaded = await transact("r", () => load(caseId));
        const { stored, revealed, hiddenQuestions, answers, evidenceById } = loaded;
        const answerTo = new Map(answers.map((answer) => [answer.questionId, answer]));
        const attachedTo = new Map<string, EvidenceItem[]>(
          revealed.map(({ id }) => [
            id,
            (answerTo.get(id)?.evidenceIds ?? [])
              .flatMap((evidenceId) => evidenceById.get(evidenceId) ?? [])
              .slice(0, MAX_EVIDENCE),
          ]),
        );
        const given = new Map<string, GivenAnswer>(
          revealed.map(({ id }) => {
            const answer = answerTo.get(id)?.answer;
            const itemIds = (attachedTo.get(id) ?? []).map(({ source }) => source.itemId);
            return [id, { itemIds, ...(answer !== undefined && { answer }) }];
          }),
        );
        const { manifest, content } = stored;
        const { results, ending } = await gradeReport(content.report, given, manifest.kdfIterations);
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
            [...attachedTo.values()].flat().map((evidence) => [evidence.id, evidence]),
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
                evidence: (attachedTo.get(question.id) ?? []).map(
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

    closed: async () => (await db.reports.toArray()).sort((a, b) =>
      b.submittedAt.localeCompare(a.submittedAt),
    ),
  };
}
