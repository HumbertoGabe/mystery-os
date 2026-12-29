import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { createInvestigation, type Investigation } from "../services/evidence/investigation.ts";
import { changePreferences } from "../services/settings/preferences.ts";
import { createVfs } from "../services/vfs/vfs.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createCases, type Cases } from "./cases.ts";
import { createReports, type Reports } from "./reports.ts";

const CASE = "smoke-case";
// One question, so that a report can be fully confirmed in a few steps.
const short = structuredClone(source);
short.questions = short.questions.slice(0, 1);
short.endings = short.endings.slice(1);
short.rules = [];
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
