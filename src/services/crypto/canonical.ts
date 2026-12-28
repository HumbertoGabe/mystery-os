// The one place that turns what a person typed into the text that keys and digests use. The
// builder, the verifier and the game must all call it, or correct answers stop matching.

export type Normalization = "relaxed" | "exact";
export type QuestionType = "single" | "multiple" | "date" | "code";
export type Precision = "day" | "hour" | "minute";

/** An option ID, option IDs, a local date such as 2026-03-01T10:20, or a code. */
export type Answer = string | string[];

const VALUE_SEPARATOR = "\u001f";
const ANSWER_SEPARATOR = "\u001e";
const DATE_LENGTH: Record<Precision, number> = { day: 10, hour: 13, minute: 16 };

function relax(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizePassword(text: string, mode: Normalization): string {
  return mode === "exact" ? text.normalize("NFC").trim() : relax(text);
}

/** Null when there is no usable answer. */
export function canonicalAnswer(
  question: { type: QuestionType; precision?: Precision },
  answer: Answer | undefined,
): string | null {
  if (answer === undefined) return null;
  if (question.type === "multiple") {
    const ids = [...new Set(typeof answer === "string" ? [answer] : answer)].sort();
    return ids.length === 0 ? null : ids.join(VALUE_SEPARATOR);
  }
  if (typeof answer !== "string") return null;
  if (question.type === "code") return relax(answer).replace(/[\s.\-\u2010\u2011/]/g, "") || null;
  if (question.type === "single") return answer || null;
  const length = DATE_LENGTH[question.precision ?? "minute"];
  const date = answer.slice(0, length);
  return /^\d{4}-\d{2}-\d{2}(T\d{2}(:\d{2})?)?$/.test(date) && date.length === length ? date : null;
}

/** The text that opens an ending, or null if any of its questions has no answer. */
export function combineAnswers(canonical: (string | null)[]): string | null {
  return canonical.includes(null) ? null : canonical.join(ANSWER_SEPARATOR);
}

/** Text hashed into the ID of an extracted or decrypted item. */
export function derivationText(parentItemId: string, method: string, innerPath: string): string {
  return [parentItemId, method, innerPath].join(VALUE_SEPARATOR);
}
