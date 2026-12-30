import { canonicalAnswer } from "../services/crypto/canonical.ts";
import type { MysteryDatabase } from "../storage/database.ts";
import type { Guidance, UnopenedPlace } from "./guidance.ts";
import { storedId } from "./ids.ts";
import type { Reports } from "./reports.ts";

export type Objective = {
  id: string;
  /** As in the report, from 1. */
  number: number;
  text: string;
  /** What is missing. Being right is never told, except for a group that was checked. */
  state: "open" | "unproven" | "answered" | "confirmed";
  isNew: boolean;
};

export type FirstSteps = { briefing: boolean; open: boolean; collect: boolean; answer: boolean };

export type ObjectivesNow = {
  questions: Objective[];
  steps: FirstSteps;
  places: UnopenedPlace[];
  /** The last one that the player had never opened before. */
  lastFile?: { id: string; name: string };
};

export type NextStep =
  | { kind: "briefing" | "collect" | "deliver" }
  | { kind: "news"; appId: string }
  | { kind: "prove" | "think"; questionId: string; number: number }
  | { kind: "look"; deviceId: string; name: string };

/**
 * What could be done now, the most useful first. It knows only what the screen already tells, and
 * nothing about which items matter. `newsAppId` is the application with something new.
 */
export function nextSteps(
  { steps, questions, places }: Pick<ObjectivesNow, "steps" | "questions" | "places">,
  newsAppId: string | undefined,
): NextStep[] {
  if (!steps.briefing) return [{ kind: "briefing" }];
  const about = (kind: "prove" | "think", state: Objective["state"]): NextStep[] =>
    questions
      .filter((question) => question.state === state)
      .slice(0, 1)
      .map(({ id, number }) => ({ kind, questionId: id, number }));
  const look: NextStep[] = places
    .filter(({ files, mails, chats }) => files + mails + chats > 0)
    .slice(0, 1)
    .map(({ id, name }) => ({ kind: "look", deviceId: id, name }));
  if (!steps.open && look.length > 0) return look;
  const isReady =
    questions.length > 0 &&
    questions.every(({ state }) => state === "answered" || state === "confirmed");
  return [
    ...(newsAppId === undefined ? [] : [{ kind: "news", appId: newsAppId } as const]),
    ...about("prove", "unproven"),
    ...(steps.collect ? [] : [{ kind: "collect" } as const]),
    ...(isReady ? [{ kind: "deliver" } as const] : []),
    ...look,
    ...about("think", "open"),
  ];
}

export interface Objectives {
  /** Null when the case is not being investigated. */
  get(caseId: string): Promise<ObjectivesNow | null>;
}

export function createObjectives(
  db: MysteryDatabase,
  reports: Reports,
  guidance: Guidance,
): Objectives {
  return {
    get: async (caseId) => {
      const draft = await reports.draft(caseId);
      const guide = await guidance.get(caseId);
      const progress = await db.progress.get(caseId);
      if (!draft || !guide || !progress) return null;
      const saved = new Set(await db.evidence.where("caseId").equals(caseId).primaryKeys());

      const questions = draft.questions.map((question, index): Objective => {
        const given = draft.answers.find(({ questionId }) => questionId === question.id);
        const isAnswered = canonicalAnswer(question, given?.answer) !== null;
        const isProven = given?.evidenceIds.some((id) => saved.has(id)) ?? false;
        const isConfirmed = draft.groups.some(
          ({ state, questionIds }) => state === "confirmed" && questionIds.includes(question.id),
        );
        const state = isProven ? "answered" : "unproven";
        return {
          id: question.id,
          number: index + 1,
          text: question.text,
          state: isConfirmed ? "confirmed" : isAnswered ? state : "open",
          isNew: progress.unseenIds?.includes(question.id) ?? false,
        };
      });

      const opened = await db.entries.bulkGet(
        progress.openedIds.map((itemId) => storedId(caseId, itemId)),
      );
      const lastFile = opened.findLast((entry) => entry?.kind === "file");
      const hasOpened = progress.openedIds.length > 0;
      return {
        questions,
        steps: {
          briefing: progress.hasReadBriefing === true || hasOpened,
          open: hasOpened,
          collect: progress.lastEvidenceNumber > 0,
          answer: questions.some(({ state }) => state !== "open"),
        },
        places: guide.places,
        ...(lastFile && { lastFile: { id: lastFile.id, name: lastFile.name } }),
      };
    },
  };
}
