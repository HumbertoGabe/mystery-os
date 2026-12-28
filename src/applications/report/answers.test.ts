import { expect, it } from "vitest";
import type { VisibleQuestion } from "../../case-engine/report-types.ts";
import { describeAnswer } from "./answers.ts";

const base = { id: "q", text: "" };
const options = [
  { id: "a", label: "Opção A" },
  { id: "b", label: "Opção B" },
];

it.each<[VisibleQuestion, string | string[] | undefined, string]>([
  [{ ...base, type: "single", options }, "a", "Opção A"],
  [{ ...base, type: "multiple", options }, ["a", "b"], "Opção A, Opção B"],
  [{ ...base, type: "code" }, "AB-1", "AB-1"],
  [{ ...base, type: "date", precision: "day" }, "2026-02-27", "27/02/2026"],
  [{ ...base, type: "date", precision: "hour" }, "2026-02-27T09", "27/02/2026, 09h"],
  [{ ...base, type: "date", precision: "minute" }, "2026-02-27T09:05", "27/02/2026, 09:05"],
  [{ ...base, type: "date", precision: "hour" }, "2026-02-27T", "Sem resposta"],
  [{ ...base, type: "multiple", options }, [], "Sem resposta"],
  [{ ...base, type: "code" }, undefined, "Sem resposta"],
])("describes the answer to %j", (question, answer, expected) => {
  expect(describeAnswer(question, answer)).toBe(expected);
});
