import type { Crop, CustodyLine, Finding } from "../services/evidence/types.ts";
import type { Answer } from "../services/crypto/canonical.ts";
import type { Difficulty } from "../services/settings/preferences.ts";
import type { Decision, Question } from "./schemas.ts";

export type QuestionResult = "proven" | "unproven" | "unconfirmed";

/** What the player wrote so far. */
export type StoredAnswer = {
  caseId: string;
  questionId: string;
  answer?: Answer;
  explanation: string;
  evidenceIds: string[];
};

/** A question as the player may see it: nothing about accepted answers or evidence. */
export type VisibleQuestion = Pick<
  Question,
  "id" | "text" | "type" | "options" | "precision" | "timeZone"
>;

export type VisibleGroup = {
  id: string;
  questionIds: string[];
  /**
   * `incomplete`: something has no answer or no evidence. `unchanged`: the last check failed, and
   * the player did not change an answer and add new evidence since.
   */
  state: "incomplete" | "ready" | "unchanged" | "confirmed";
};

export type VisibleDecision = Pick<Decision, "id" | "kind" | "text" | "options">;

export type ReportedEvidence = {
  number: number;
  title: string;
  sha256?: string;
  findings: Finding[];
  crops?: Crop[];
};

/** Where a part of the truth was. */
export type RevealedSource = {
  name: string;
  deviceName: string;
  /** Missing when the player did not save it as evidence. */
  evidenceNumber?: number;
};

/** Complete on its own, since the case may be reset or updated later. */
export type ClosedReport = {
  id: string;
  caseId: string;
  title: string;
  version: string;
  startsAt: string;
  timeZone: string;
  submittedAt: string;
  investigationMs: number;
  questions: {
    question: VisibleQuestion;
    answer?: Answer;
    explanation: string;
    result: QuestionResult;
    evidence: ReportedEvidence[];
  }[];
  /** Missing when there was nothing to decide. No `choice` means that the player left it open. */
  decisions?: { text: string; choice?: string }[];
  hiddenQuestions: number;
  /** Missing in reports from before the hints. */
  hintsUsed?: number;
  difficulty?: Difficulty;
  /** Times that someone left because the proof said nothing. */
  interruptedInterviews?: number;
  deniedRequests?: number;
  /** Deliveries before this one that were not confirmed. Missing in older reports. */
  failedAttempts?: number;
  method: CustodyLine[];
  ending: { title: string; text: string; isProven: boolean };
  /** Missing when the case has none. */
  resolution?: string;
  /** Missing when the case has none. */
  revelations?: { text: string; sources: RevealedSource[] }[];
};
