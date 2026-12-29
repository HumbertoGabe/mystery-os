import { deedsOf, openProgress, react, type TimeSource } from "../services/evidence/log.ts";
import type { CaseProgress, InterviewStep, MysteryDatabase, StoredCase } from "../storage/database.ts";
import { holds } from "./rules.ts";
import type { Interview } from "./schemas.ts";

/** Wrong proofs that a person takes before leaving. */
export const PATIENCE = 3;

export type InterviewLine =
  | { kind: "question"; text: string }
  | { kind: "statement"; id: string; text: string }
  | { kind: "shown"; number: number; title: string; about: string }
  /** Nothing that could be contested: greetings and evasive answers. */
  | { kind: "said"; text: string }
  | { kind: "returned" };

export type VisibleInterview = Pick<Interview, "id" | "name" | "description"> & {
  lines: InterviewLine[];
  topics: { id: string; question: string; isAsked: boolean }[];
  /** Wrong proofs left before the person goes away. */
  patience: number;
  /** Must be called back before anything else. */
  isAway: boolean;
  isNew: boolean;
};

/** `repeated` costs nothing: this was already shown about this statement. */
export type ShowResult = "right" | "wrong" | "repeated";

export interface Interviews {
  list(caseId: string): Promise<VisibleInterview[]>;
  ask(caseId: string, interviewId: string, topicId: string): Promise<void>;
  /** Null when it could not be shown. */
  show(
    caseId: string,
    interviewId: string,
    statementId: string,
    evidenceId: string,
  ): Promise<ShowResult | null>;
  callBack(caseId: string, interviewId: string): Promise<void>;
}

export const visibleInterviews = ({ content }: StoredCase, progress: CaseProgress): Interview[] =>
  (content.interviews ?? []).filter(
    ({ id, startsHidden }) => !startsHidden || progress.revealedInterviewIds?.includes(id),
  );

const isWrong = (step: InterviewStep) =>
  step.type === "shown" && step.confrontationId === undefined;

/** Since the person arrived or came back. */
function patienceLeft(steps: InterviewStep[]): number {
  const start = steps.findLastIndex(({ type }) => type === "returned");
  return PATIENCE - steps.slice(start + 1).filter(isWrong).length;
}

/** Everything that was said, in order, rebuilt from what the player did. */
function linesOf(interview: Interview, steps: InterviewStep[]): InterviewLine[] {
  const { topics, confrontations, deflections, greeting, goodbye } = interview;
  const statements = [...topics, ...confrontations].flatMap((one) => one.statements);
  const lines: InterviewLine[] = [{ kind: "said", text: greeting }];
  let mistakes = 0;
  steps.forEach((step, index) => {
    if (step.type === "returned") {
      lines.push({ kind: "returned" });
      return;
    }
    if (step.type === "asked") {
      const topic = topics.find(({ id }) => id === step.topicId);
      if (!topic) return;
      lines.push({ kind: "question", text: topic.question });
      lines.push(...topic.statements.map((one) => ({ kind: "statement" as const, ...one })));
      return;
    }
    const { number, title, statementId, confrontationId } = step;
    const about = statements.find(({ id }) => id === statementId)?.text ?? "";
    lines.push({ kind: "shown", number, title, about });
    if (confrontationId !== undefined) {
      const answer = confrontations.find(({ id }) => id === confrontationId)?.statements ?? [];
      lines.push(...answer.map((one) => ({ kind: "statement" as const, ...one })));
      return;
    }
    const isLast = patienceLeft(steps.slice(0, index + 1)) <= 0;
    const evasive = deflections[mistakes % deflections.length] ?? "";
    lines.push({ kind: "said", text: isLast ? goodbye : evasive });
    mistakes += 1;
  });
  return lines;
}

export function createInterviews(db: MysteryDatabase, clock: TimeSource): Interviews {
  /** Everything a change needs, or null when nothing can change. Inside a transaction. */
  async function load(caseId: string, interviewId: string) {
    const stored = await db.cases.get(caseId);
    const progress = await openProgress(db, clock, caseId);
    if (!stored || typeof progress === "string") return null;
    const interview = visibleInterviews(stored, progress).find(({ id }) => id === interviewId);
    return interview && { progress, interview, steps: progress.interviews?.[interviewId] ?? [] };
  }

  async function add(
    progress: CaseProgress,
    interviewId: string,
    step: InterviewStep,
    heard: { id: string }[] = [],
  ): Promise<void> {
    const steps = progress.interviews?.[interviewId] ?? [];
    progress.interviews = { ...progress.interviews, [interviewId]: [...steps, step] };
    for (const { id } of heard) if (!progress.openedIds.includes(id)) progress.openedIds.push(id);
    await react(db, progress);
  }

  return {
    list: (caseId) =>
      db.transaction("r", db.tables, async () => {
        const stored = await db.cases.get(caseId);
        const progress = await db.progress.get(caseId);
        if (!stored || !progress) return [];
        const deeds = await deedsOf(db, progress);
        return visibleInterviews(stored, progress).map((interview) => {
          const { id, name, description, topics } = interview;
          const steps = progress.interviews?.[id] ?? [];
          const isAsked = (topicId: string) =>
            steps.some((step) => step.type === "asked" && step.topicId === topicId);
          const patience = patienceLeft(steps);
          return {
            id,
            name,
            description,
            lines: linesOf(interview, steps),
            topics: topics.flatMap(({ id: topicId, question, needs }) => {
              const asked = isAsked(topicId);
              const isOffered = asked || !needs || holds(needs, progress.flags, deeds);
              return isOffered ? [{ id: topicId, question, isAsked: asked }] : [];
            }),
            patience,
            isAway: patience <= 0,
            isNew: progress.unseenIds?.includes(id) ?? false,
          };
        });
      }),

    ask: (caseId, interviewId, topicId) =>
      db.transaction("rw", db.tables, async () => {
        const loaded = await load(caseId, interviewId);
        if (!loaded || patienceLeft(loaded.steps) <= 0) return;
        const { progress, interview, steps } = loaded;
        const topic = interview.topics.find(({ id }) => id === topicId);
        const isDone = steps.some((step) => step.type === "asked" && step.topicId === topicId);
        if (!topic || isDone) return;
        const { needs } = topic;
        if (needs && !holds(needs, progress.flags, await deedsOf(db, progress))) return;
        await add(progress, interviewId, { type: "asked", topicId }, topic.statements);
      }),

    show: (caseId, interviewId, statementId, evidenceId) =>
      db.transaction("rw", db.tables, async () => {
        const loaded = await load(caseId, interviewId);
        const evidence = await db.evidence.get(evidenceId);
        if (!loaded || evidence?.caseId !== caseId) return null;
        const { progress, interview, steps } = loaded;
        const isHeard = linesOf(interview, steps).some(
          (line) => line.kind === "statement" && line.id === statementId,
        );
        if (!isHeard || patienceLeft(steps) <= 0) return null;
        const { number, title, source } = evidence;
        const answer = interview.confrontations.find(
          (one) => one.statementId === statementId && one.accepts.includes(source.itemId),
        );
        const isRepeated = steps.some(
          (step) =>
            step.type === "shown" &&
            step.statementId === statementId &&
            (step.number === number || (answer && step.confrontationId === answer.id)),
        );
        if (isRepeated) return "repeated";
        const step = { type: "shown" as const, statementId, number, title };
        await add(
          progress,
          interviewId,
          answer ? { ...step, confrontationId: answer.id } : step,
          answer?.statements,
        );
        return answer ? "right" : "wrong";
      }),

    callBack: (caseId, interviewId) =>
      db.transaction("rw", db.tables, async () => {
        const loaded = await load(caseId, interviewId);
        if (!loaded || patienceLeft(loaded.steps) > 0) return;
        await add(loaded.progress, interviewId, { type: "returned" });
      }),
  };
}

/** How many times someone left because of wrong proofs. */
export const countInterruptions = (progress: CaseProgress): number =>
  Object.values(progress.interviews ?? {}).reduce(
    (sum, steps) =>
      sum +
      steps.filter(({ type }) => type === "returned").length +
      (patienceLeft(steps) <= 0 ? 1 : 0),
    0,
  );
