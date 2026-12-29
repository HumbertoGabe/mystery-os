import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { plain } from "../../fixtures/smoke-case/plain.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { createInvestigation, type Investigation } from "../services/evidence/investigation.ts";
import { derivedItemId } from "../services/crypto/hash.ts";
import { changePreferences } from "../services/settings/preferences.ts";
import { createVfs } from "../services/vfs/vfs.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createCases, type Cases } from "./cases.ts";
import { createReports, type Reports } from "./reports.ts";

const CASE = "smoke-case";
// One question, so that a report can be fully confirmed in a few steps.
const short = plain(source);
short.manifest.version = "1.0.0";
short.questions = short.questions.slice(0, 1);
short.endings = short.endings.slice(1);
short.hints = short.hints.slice(0, 1);
const packed = await buildCase(short, { kdfIterations: 1 });

let count = 0;
let db: MysteryDatabase;
let cases: Cases;
let reports: Reports;
let investigation: Investigation;

beforeEach(async () => {
  count += 1;
  db = openDatabase(`reports-${String(count)}`);
  const clock = { take: () => 0 };
  cases = createCases(db);
  await cases.importPackage(packed);
  await cases.open(CASE);
  reports = createReports(db, clock);
  investigation = createInvestigation(db, createVfs(db), clock);
});

async function answer(value: string, isProven = false) {
  const evidenceIds: string[] = [];
  if (isProven) {
    const collected = await investigation.collect(`${CASE}:f-0002`);
    if (collected.ok) evidenceIds.push(collected.value.evidence.id);
  }
  await reports.saveAnswer({
    caseId: CASE,
    questionId: "q-0001",
    answer: value,
    explanation: "",
    evidenceIds,
  });
}

const failed = { ok: false, error: { code: "NOT_CONFIRMED" } };

describe("trying again", () => {
  it.each(["normal", "realistic"] as const)(
    "keeps the case open in the %s mode, without saying how much is wrong",
    async (difficulty) => {
      await changePreferences(db, { difficulty });
      await answer("o-0001");
      expect(await reports.submit(CASE)).toEqual(failed);
      expect(await reports.draft(CASE)).toMatchObject({ answers: [{ answer: "o-0001" }] });
      expect(await reports.closed()).toEqual([]);
    },
  );

  it("says in the relaxed mode how many questions are not confirmed", async () => {
    await changePreferences(db, { difficulty: "relaxed" });
    expect(await reports.submit(CASE)).toEqual({
      ok: false,
      error: { code: "NOT_CONFIRMED", unconfirmed: 1 },
    });
  });

  it("closes a proven report with the resolution and the number of attempts", async () => {
    await reports.submit(CASE);
    await answer("o-0002");
    expect(await reports.submit(CASE)).toEqual(failed);
    await answer("o-0002", true);
    expect(await reports.submit(CASE)).toMatchObject({
      value: { failedAttempts: 2, resolution: source.resolution },
    });
  });

  it("shows the resolution to who gives up, and then the case stays closed", async () => {
    await answer("o-0001");
    const closed = await reports.submit(CASE, { isFinal: true });
    expect(closed).toMatchObject({
      value: { failedAttempts: 0, resolution: source.resolution, ending: { title: "Final errado" } },
    });
    expect(await reports.reopen(CASE)).toBe(false);
    expect(await reports.draft(CASE)).toBeNull();
  });

  it("never shows the resolution before the end", async () => {
    expect(source.resolution).toBeTruthy();
    const shown = JSON.stringify([await reports.draft(CASE), await cases.active()]);
    expect(shown).not.toContain(source.resolution);
  });
});

describe("a report closed before cases had a resolution", () => {
  const removeResolution = () =>
    db.cases.toCollection().modify(({ content }) => {
      delete content.report.resolution;
    });

  it("can be reopened with its answers, and stays in the list", async () => {
    await removeResolution();
    await answer("o-0001");
    await reports.submit(CASE, { isFinal: true });
    expect(await reports.reopen(CASE)).toBe(true);
    expect(await reports.draft(CASE)).toMatchObject({ answers: [{ answer: "o-0001" }] });
    expect(await reports.closed()).toHaveLength(1);
  });

  it("stays closed when everything was proven", async () => {
    await removeResolution();
    await answer("o-0002", true);
    expect(await reports.submit(CASE)).toMatchObject({ ok: true });
    expect(await reports.reopen(CASE)).toBe(false);
  });

  it("is not reopened by the report of an earlier attempt", async () => {
    await removeResolution();
    await reports.submit(CASE, { isFinal: true });
    await cases.reset(CASE);
    expect(await reports.reopen(CASE)).toBe(false);
    expect(await db.progress.count()).toBe(0);
  });
});

describe("what a delivery sets off", () => {
  const install = async (change: (copy: typeof source) => void) => {
    const copy = structuredClone(short);
    copy.manifest.version = "9.0.0";
    change(copy);
    const imported = await cases.importPackage(await buildCase(copy, { kdfIterations: 1 }));
    expect(imported.ok).toBe(true);
  };
  const titles = async () => (await cases.active())?.notices.map(({ title }) => title);

  it("lets the case answer to a wrong report, at the number of times it asks for", async () => {
    await install((copy) => {
      copy.rules = [
        {
          id: "r-0001",
          when: { type: "reportFailed", times: 2 },
          then: [{ type: "notify", title: "Outro caminho", body: "" }],
        },
      ];
    });
    await answer("o-0001");
    await reports.submit(CASE);
    expect(await titles()).toEqual([]);
    await reports.submit(CASE);
    await reports.submit(CASE);
    expect(await titles()).toEqual(["Outro caminho"]);
  });

  it("tells where each revelation was, and which ones the player had saved", async () => {
    await install((copy) => {
      copy.revelations = [
        {
          text: "Primeira.",
          items: ["f-0002", { extractedFrom: "f-0007", path: "leia.txt" }],
        },
        { text: "Segunda.", items: ["m-0002"] },
      ];
    });
    await answer("o-0002", true);
    expect(JSON.stringify(await reports.draft(CASE))).not.toContain("Primeira.");
    expect(await reports.submit(CASE)).toMatchObject({
      value: {
        revelations: [
          {
            text: "Primeira.",
            sources: [
              { name: "leia-me.txt", deviceName: "Notebook de teste", evidenceNumber: 1 },
              { name: "leia.txt", deviceName: "Notebook de teste" },
            ],
          },
          { text: "Segunda.", sources: [{ name: "Re: Planilha de teste" }] },
        ],
      },
    });
  });
});


describe("checking questions together", () => {
  const packedWhole = buildCase(source, { kdfIterations: 1 });
  const GROUP = "gr-0001";
  const stateNow = async () => (await reports.draft(CASE))?.groups.map(({ state }) => state);
  const evidenceOf = async (itemId: string) => {
    const result = await investigation.collect(`${CASE}:${itemId}`);
    if (!result.ok) throw new Error(result.error.code);
    return result.value.evidence.id;
  };
  const give = (questionId: string, value: string, evidenceIds: string[]) =>
    reports.saveAnswer({ caseId: CASE, questionId, answer: value, explanation: "", evidenceIds });

  beforeEach(async () => {
    await cases.importPackage(await packedWhole, { allowsReset: true });
    await cases.open(CASE);
  });

  it("asks for a changed answer and something new after a failure", async () => {
    expect(await stateNow()).toEqual(["incomplete"]);
    const right = await evidenceOf("f-0002");
    await give("q-0001", "o-0001", [right]);
    expect(await reports.checkGroup(CASE, GROUP)).toBeNull();
    await give("q-0002", "1234", [right]);
    expect(await stateNow()).toEqual(["ready"]);
    expect(await reports.checkGroup(CASE, GROUP)).toBe(false);
    expect(await stateNow()).toEqual(["unchanged"]);

    await give("q-0001", "o-0002", [right]);
    expect(await stateNow()).toEqual(["unchanged"]);
    expect(await reports.checkGroup(CASE, GROUP)).toBeNull();
    const other = await evidenceOf("f-0006");
    await give("q-0002", "1234", [other]);
    expect(await stateNow()).toEqual(["ready"]);
    // The code is right, but nothing proves it. It does not say which one is wrong.
    expect(await reports.checkGroup(CASE, GROUP)).toBe(false);
    expect((await db.progress.get(CASE))?.failedAttempts).toBeUndefined();
  });

  it("does not take the same file saved again as new", async () => {
    const first = await evidenceOf("f-0002");
    await give("q-0001", "o-0001", [first]);
    await give("q-0002", "1", [first]);
    await reports.checkGroup(CASE, GROUP);
    await investigation.remove(first);
    const again = await evidenceOf("f-0002");
    expect(again).not.toBe(first);
    await give("q-0001", "o-0002", [again]);
    await give("q-0002", "2", [again]);
    expect(await stateNow()).toEqual(["unchanged"]);
  });

  it("holds the answers of a group that is right", async () => {
    const extracted = await derivedItemId("f-0007", "extract", "interno/segredo.cofre");
    const secret = await derivedItemId(extracted, "decrypt");
    const [one, other] = [await evidenceOf("f-0002"), await evidenceOf("f-0006")];
    await db.evidence.where("id").equals(other).modify((item) => {
      item.source.itemId = secret;
    });
    await give("q-0001", "o-0002", [one]);
    await give("q-0002", "1234", [other]);
    expect(await reports.checkGroup(CASE, GROUP)).toBe(true);
    expect(await stateNow()).toEqual(["confirmed"]);
    await give("q-0001", "o-0001", []);
    const answers = (await reports.draft(CASE))?.answers;
    expect(answers?.find(({ questionId }) => questionId === "q-0001")?.answer).toBe("o-0002");
  });

  it("puts the decisions in the closed report, and shows one only when it is time", async () => {
    expect((await reports.draft(CASE))?.decisions.map(({ id }) => id)).toEqual(["dc-0001"]);
    await db.progress.where("caseId").equals(CASE).modify((progress) => {
      progress.unlockedIds = ["lock-0001"];
    });
    expect((await reports.draft(CASE))?.decisions.map(({ id }) => id)).toEqual(["dc-0001", "dc-0002"]);
    await give("dc-0002", "o-0002", []);
    await give("q-0001", "o-0002", []);
    await give("q-0002", "1234", []);
    const closed = await reports.submit(CASE, { isFinal: true });
    expect(closed).toMatchObject({
      value: {
        decisions: [
          { text: "A tabela foi recebida?" },
          { choice: "Deixar de fora" },
        ],
        ending: { text: "Versão sem prova do final certo.\n\nA anotação pessoal ficou guardada." },
      },
    });
  });
});
