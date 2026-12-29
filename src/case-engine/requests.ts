import { openProgress, react, type TimeSource } from "../services/evidence/log.ts";
import type {
  CaseProgress,
  MysteryDatabase,
  RequestAttempt,
  StoredCase,
} from "../storage/database.ts";
import { MAX_EVIDENCE } from "./report.ts";
import type { OfficialRequest } from "./schemas.ts";

export type VisibleRequest = Pick<OfficialRequest, "id" | "title" | "recipient" | "description"> & {
  /** Oldest first. */
  attempts: (Pick<RequestAttempt, "evidence" | "isGranted"> & { reply: string })[];
  isGranted: boolean;
  isNew: boolean;
};

/** `repeated`: the same evidence was already denied, so it was not sent again. */
export type SendResult = "granted" | "denied" | "repeated";

export interface Requests {
  list(caseId: string): Promise<VisibleRequest[]>;
  /** Null when it could not be sent. Takes from one to `MAX_EVIDENCE` pieces of evidence. */
  send(caseId: string, requestId: string, evidenceIds: string[]): Promise<SendResult | null>;
}

export const visibleRequests = (
  { content }: StoredCase,
  progress: CaseProgress,
): OfficialRequest[] =>
  (content.requests ?? []).filter(
    ({ id, startsHidden }) => !startsHidden || progress.revealedRequestIds?.includes(id),
  );

const wasGranted = (attempts: RequestAttempt[]) => attempts.some(({ isGranted }) => isGranted);

export function createRequests(db: MysteryDatabase, clock: TimeSource): Requests {
  return {
    list: (caseId) =>
      db.transaction("r", db.tables, async () => {
        const stored = await db.cases.get(caseId);
        const progress = await db.progress.get(caseId);
        if (!stored || !progress) return [];
        return visibleRequests(stored, progress).map((request) => {
          const { id, title, recipient, description, granted, denied } = request;
          const attempts = progress.requests?.[id] ?? [];
          return {
            id,
            title,
            recipient,
            description,
            attempts: attempts.map(({ evidence, isGranted }) => ({
              evidence,
              isGranted,
              reply: isGranted ? granted : denied,
            })),
            isGranted: wasGranted(attempts),
            isNew: progress.unseenIds?.includes(id) ?? false,
          };
        });
      }),

    send: (caseId, requestId, evidenceIds) =>
      db.transaction("rw", db.tables, async () => {
        const stored = await db.cases.get(caseId);
        const progress = await openProgress(db, clock, caseId);
        if (!stored || typeof progress === "string") return null;
        const request = visibleRequests(stored, progress).find(({ id }) => id === requestId);
        const attempts = progress.requests?.[requestId] ?? [];
        const attached = (await db.evidence.bulkGet([...new Set(evidenceIds)]))
          .flatMap((item) => (item?.caseId === caseId ? [item] : []))
          .sort((a, b) => a.number - b.number);
        const isValid = attached.length > 0 && attached.length <= MAX_EVIDENCE;
        if (!request || !isValid || wasGranted(attempts)) return null;

        const evidence = attached.map(({ number, title }) => ({ number, title }));
        const key = (list: { number: number }[]) => list.map(({ number }) => number).join(" ");
        if (attempts.some((one) => key(one.evidence) === key(evidence))) return "repeated";
        const { length } = attached.filter(({ source }) => request.accepts.includes(source.itemId));
        const isGranted = length >= request.minimum;
        progress.requests = {
          ...progress.requests,
          [requestId]: [...attempts, { evidence, isGranted }],
        };
        await react(db, progress);
        return isGranted ? "granted" : "denied";
      }),
  };
}

export const countDenied = (progress: CaseProgress): number =>
  Object.values(progress.requests ?? {})
    .flat()
    .filter(({ isGranted }) => !isGranted).length;
