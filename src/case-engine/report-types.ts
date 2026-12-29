import type { Crop, CustodyLine, Finding } from "../services/evidence/types.ts";
import type { Answer } from "../services/crypto/canonical.ts";
import type { Difficulty } from "../services/settings/preferences.ts";
import type { Question } from "./schemas.ts";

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
