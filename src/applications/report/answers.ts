import type { VisibleQuestion } from "../../case-engine/report-types.ts";
import { canonicalAnswer, type Answer } from "../../services/crypto/canonical.ts";

export const precisionLabels = { day: "dia", hour: "dia e hora", minute: "dia, hora e minuto" };

export function isAnswered(question: VisibleQuestion, answer: Answer | undefined): boolean {
  return canonicalAnswer(question, answer) !== null;
}

/** How an answer reads in the finished report. */
export function describeAnswer(question: VisibleQuestion, answer: Answer | undefined): string {
  if (answer === undefined || !isAnswered(question, answer)) return "Sem resposta";
  const labelOf = (id: string) => question.options?.find((option) => option.id === id)?.label ?? id;
  if (typeof answer !== "string") return answer.map(labelOf).join(", ");
  if (question.type === "date") {
    const [day = "", time = ""] = answer.split("T");
    const date = day.split("-").reverse().join("/");
    if (time === "") return date;
    return question.precision === "hour" ? `${date}, ${time.slice(0, 2)}h` : `${date}, ${time}`;
  }
  return question.type === "code" ? answer : labelOf(answer);
}
