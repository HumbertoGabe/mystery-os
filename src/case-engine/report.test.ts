import { describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { plain } from "../../fixtures/smoke-case/plain.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import type { CaseSource } from "../../tools/case-builder/source.ts";
import type { Answer } from "../services/crypto/canonical.ts";
import { derivedItemId } from "../services/crypto/hash.ts";
import { readPackage } from "./package.ts";
import { gradeReport, type GivenAnswer } from "./report.ts";

const iterations = 2;

async function reportOf(changed: CaseSource = source) {
  const opened = await readPackage(await buildCase(changed, { kdfIterations: iterations }));
  if (!opened.ok) throw new Error(opened.error.detail);
  return opened.value.content.report;
}

const report = await reportOf();
const secret = await derivedItemId(
  await derivedItemId("f-0007", "extract", "interno/segredo.cofre"),
  "decrypt",
);

async function grade(given: Record<string, [Answer, ...string[]]>, from = report) {
  const answers = new Map<string, GivenAnswer>(
    Object.entries(given).map(([id, [answer, ...itemIds]]) => [id, { answer, itemIds }]),
  );
  const { results, ending } = await gradeReport(from, answers, iterations);
  return { ...Object.fromEntries(results), ending };
}

const proven = { title: "Final certo", text: "Versão comprovada do final certo.", isProven: true };
const unproven = {
  title: "Final certo",
  text: "Versão sem prova do final certo.",
  isProven: false,
};

describe("grading", () => {
  it("proves right answers with accepted evidence", async () => {
    expect(
      await grade({
        "q-0001": ["o-0002", "f-0002"],
        "q-0002": ["ab 1234", "f-0001", secret],
        "q-0003": ["2026-02-27T22:41", "f-0006"],
      }),
    ).toEqual({
      "q-0001": "proven",
      "q-0002": "proven",
      "q-0003": "proven",
      "q-0004": "unconfirmed",
      ending: { ...proven, text: `${proven.text}\n\nNinguém contestou as provas.` },
    });
  });

  it.each(["AB-1234", "1234"])("opens the same ending with the answer %s", async (code) => {
    const { ending } = await grade({
      "q-0001": ["o-0002", "f-0002"],
      "q-0002": [code, secret],
    });
    expect(ending).toEqual(proven);
  });

  it("does not prove without accepted evidence among the first five", async () => {
    const irrelevant = ["f-1", "f-2", "f-3", "f-4", "f-5"];
    expect(
      await grade({
        "q-0001": ["o-0002", ...irrelevant, "f-0002"],
        "q-0002": ["1234", secret],
      }),
    ).toMatchObject({ "q-0001": "unproven", "q-0002": "proven", ending: unproven });
  });

  it("ignores questions that do not select the ending", async () => {
    const { ending } = await grade({
      "q-0001": ["o-0002", "f-0002"],
      "q-0002": ["1234", secret],
      "q-0003": ["2020-01-01T00:00"],
    });
    expect(ending).toEqual(proven);
  });

  it("gives a wrong accusation its own ending, never proven", async () => {
    expect(await grade({ "q-0001": ["o-0001", "f-0002"], "q-0002": ["1234", secret] })).toEqual({
      "q-0001": "unconfirmed",
      "q-0002": "proven",
      "q-0003": "unconfirmed",
      "q-0004": "unconfirmed",
      ending: { title: "Final errado", text: "A opção A foi escolhida.", isProven: false },
    });
  });

  it("falls back to the default ending", async () => {
    const standard = { title: "Fim do teste", isProven: false };
    expect((await grade({})).ending).toMatchObject(standard);
    expect((await grade({ "q-0001": ["o-0002"], "q-0002": ["9"] })).ending).toMatchObject(standard);
  });

  it("accepts multiple choices in any order", async () => {
    const changed = await reportOf({
      ...plain(source),
      hints: [],
      questions: [
        {
          id: "q-1",
          text: "Quais?",
          type: "multiple",
          options: ["a", "b", "c"].map((id) => ({ id, label: id })),
          accepted: [["a", "c"]],
          acceptedEvidence: [],
          minimumEvidence: 0,
        },
      ],
      endings: [],
    });
    expect(await grade({ "q-1": [["c", "a"]] }, changed)).toMatchObject({ "q-1": "proven" });
    expect(await grade({ "q-1": [["a"]] }, changed)).toMatchObject({ "q-1": "unconfirmed" });
  });
});

it("keeps answers, passwords and endings out of the readable content", () => {
  const text = JSON.stringify({ ...report, defaultEnding: null, resolution: null });
  for (const secretText of ["1234", "Versão", "Final", "2026-02-27", "guia"]) {
    expect(text).not.toContain(secretText);
  }
});

it("refuses an answer that cannot be typed", async () => {
  const [, , date] = source.questions;
  if (!date) throw new Error();
  const broken = { ...source, questions: [{ ...date, accepted: ["ontem"] }], endings: [] };
  await expect(buildCase(broken, { kdfIterations: 1 })).rejects.toThrow("q-0003");
});

describe("what else changes the ending", () => {
  const right = new Map<string, GivenAnswer>([
    ["q-0001", { answer: "o-0002", itemIds: ["f-0002"] }],
    ["q-0002", { answer: "1234", itemIds: [secret] }],
    ["q-0003", { answer: "2026-02-27T22:41", itemIds: ["f-0006"] }],
  ]);

  it("answers to the decisions and to how strong the proof is", async () => {
    const choices = new Map([
      ["dc-0001", "o-0302"],
      ["dc-0002", "o-0001"],
    ]);
    const { ending } = await gradeReport(report, right, iterations, { did: () => false, choices });
    expect(ending.text.split("\n\n")).toEqual([
      "Versão comprovada do final certo.",
      "O laudo adotou a mensagem.",
      "A anotação pessoal ficou pública.",
      "Ninguém contestou as provas.",
    ]);
  });

  it("opens another ending for another way there", async () => {
    const wrong = new Map<string, GivenAnswer>([["q-0001", { answer: "o-0001", itemIds: [] }]]);
    const titleAfter = async (isDone: boolean) =>
      (await gradeReport(report, wrong, iterations, { did: () => isDone, choices: new Map() }))
        .ending.title;
    expect(await titleAfter(true)).toBe("Final do caminho");
    expect(await titleAfter(false)).toBe("Final errado");
  });
});
