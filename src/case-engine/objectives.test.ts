import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { createInvestigation, type Investigation } from "../services/evidence/investigation.ts";
import { createVfs } from "../services/vfs/vfs.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createCases, type Cases } from "./cases.ts";
import { createGuidance } from "./guidance.ts";
import { createHints } from "./hints.ts";
import { createObjectives, nextSteps, type Objective, type Objectives } from "./objectives.ts";
import { createReports, type Reports } from "./reports.ts";

const CASE = "smoke-case";
const packed = await buildCase(source, { kdfIterations: 1 });
let count = 0;
let db: MysteryDatabase;
let cases: Cases;
let investigation: Investigation;
let reports: Reports;
let objectives: Objectives;

beforeEach(async () => {
  count += 1;
  db = openDatabase(`objectives-${String(count)}`);
  cases = createCases(db);
  await cases.importPackage(packed);
  await cases.open(CASE);
  const clock = { take: () => 0 };
  investigation = createInvestigation(db, createVfs(db), clock);
  reports = createReports(db, clock);
  objectives = createObjectives(db, reports, createGuidance(db, createHints(db, clock)));
});

const answer = (questionId: string, value: string, evidenceIds: string[] = []) =>
  reports.saveAnswer({ caseId: CASE, questionId, answer: value, explanation: "", evidenceIds });
const stateOf = async (id: string) =>
  (await objectives.get(CASE))?.questions.find((one) => one.id === id)?.state;

describe("objectives", () => {
  it("shows only the questions that the player already received, all open", async () => {
    const { questions = [] } = (await objectives.get(CASE)) ?? {};
    const draft = await reports.draft(CASE);
    expect(questions.map(({ id }) => id)).toEqual(draft?.questions.map(({ id }) => id));
    expect(new Set(questions.map(({ state }) => state))).toEqual(new Set(["open"]));
  });

  it("says what is missing, and never whether the answer is right", async () => {
    const question = (await reports.draft(CASE))?.questions.find(({ type }) => type === "single");
    if (!question) throw new Error("the fixture has no question with options");
    await investigation.collect(`${CASE}:f-0002`);
    const [item] = await investigation.list(CASE);
    for (const { id } of question.options ?? []) {
      await answer(question.id, id);
      expect(await stateOf(question.id)).toBe("unproven");
      await answer(question.id, id, [item?.id ?? ""]);
      expect(await stateOf(question.id)).toBe("answered");
      // Evidence that no longer exists proves nothing.
      await answer(question.id, id, ["gone"]);
      expect(await stateOf(question.id)).toBe("unproven");
    }
  });

  it("follows the first steps", async () => {
    const steps = async () => (await objectives.get(CASE))?.steps;
    expect(await steps()).toEqual({ briefing: false, open: false, collect: false, answer: false });
    await cases.markBriefingRead(CASE);
    expect(await steps()).toMatchObject({ briefing: true, open: false });
    await investigation.opened(`${CASE}:f-0002`);
    await investigation.collect(`${CASE}:f-0002`);
    expect(await steps()).toEqual({ briefing: true, open: true, collect: true, answer: false });
  });

  it("does not ask who already investigated to read the summary", async () => {
    await investigation.opened(`${CASE}:f-0002`);
    expect((await objectives.get(CASE))?.steps.briefing).toBe(true);
  });

  it("remembers the last file that was new to the player", async () => {
    expect((await objectives.get(CASE))?.lastFile).toBeUndefined();
    await investigation.opened(`${CASE}:f-0002`);
    const mailIds = (await db.cases.get(CASE))?.content.mail.map(({ id }) => id) ?? [];
    await investigation.openedMessages(CASE, mailIds);
    expect((await objectives.get(CASE))?.lastFile).toMatchObject({ id: `${CASE}:f-0002` });
  });

  it("has nothing to say about a case that ended or never began", async () => {
    await reports.submit(CASE, { isFinal: true });
    expect(await objectives.get(CASE)).toBeNull();
    expect(await objectives.get("other")).toBeNull();
  });
});

describe("nextSteps", () => {
  const done = { briefing: true, open: true, collect: true, answer: true };
  const question = (id: string, state: Objective["state"]): Objective => ({
    id,
    number: Number(id),
    text: "",
    state,
    isNew: false,
  });
  const place = { id: "d", name: "Notebook", files: 3, mails: 0, chats: 0 };
  const kinds = (...given: Parameters<typeof nextSteps>) => nextSteps(...given).map(({ kind }) => kind);

  it("begins at the beginning", () => {
    const steps = { briefing: false, open: false, collect: false, answer: false };
    expect(kinds({ steps, questions: [question("1", "open")], places: [place] }, "mail")).toEqual([
      "briefing",
    ]);
    expect(
      kinds({ steps: { ...steps, briefing: true }, questions: [], places: [place] }, undefined)[0],
    ).toBe("look");
  });

  it("puts what arrived and what lacks proof before looking around", () => {
    const questions = [question("1", "open"), question("2", "unproven")];
    expect(kinds({ steps: done, questions, places: [place] }, "mail")).toEqual([
      "news",
      "prove",
      "look",
      "think",
    ]);
  });

  it("asks for evidence only from who has none", () => {
    const steps = { ...done, collect: false };
    expect(kinds({ steps, questions: [question("1", "open")], places: [] }, undefined)).toEqual([
      "collect",
      "think",
    ]);
  });

  it("offers to deliver when every question has an answer and a proof", () => {
    const questions = [question("1", "answered"), question("2", "confirmed")];
    const empty = { ...place, files: 0 };
    expect(kinds({ steps: done, questions, places: [empty] }, undefined)).toEqual(["deliver"]);
    // There may be something left that would change an answer, and the player decides.
    expect(kinds({ steps: done, questions, places: [place] }, undefined)).toEqual(["deliver", "look"]);
  });
});
