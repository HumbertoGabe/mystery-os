import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { createInvestigation, type Investigation } from "../services/evidence/investigation.ts";
import { changePreferences } from "../services/settings/preferences.ts";
import { createVfs } from "../services/vfs/vfs.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createCases } from "./cases.ts";
import { chooseHint, createHints, type GivenHint, type Hints } from "./hints.ts";
import { createReports, type Reports } from "./reports.ts";
import type { Hint } from "./schemas.ts";

const hint = (factId: string, order: number, changes: Partial<Hint> = {}): Hint => ({
  factId,
  questionId: "q",
  order,
  needsFacts: [],
  reachedWhen: { type: "flag", name: factId, value: true },
  texts: ["1", "2", "3"],
  ...changes,
});

/** Every hint in the order the player would get them, as "fact:level". */
function sequence(hints: Hint[], reached: string[] = [], questionId = "q"): string[] {
  const given: GivenHint[] = [];
  for (;;) {
    const next = chooseHint(hints, questionId, (id) => reached.includes(id), given);
    if (!next) return given.map(({ factId, level }) => `${factId}:${String(level)}`);
    given.push({ questionId, factId: next.hint.factId, level: next.level });
  }
}

describe("chooseHint", () => {
  it("gives three hints for each fact, in the author's order", () => {
    expect(sequence([hint("b", 2), hint("a", 1)])).toEqual(["a:1", "a:2", "a:3", "b:1", "b:2", "b:3"]);
  });

  it("never repeats a fact that was reached", () => {
    expect(sequence([hint("a", 1), hint("b", 2)], ["a"])).toEqual(["b:1", "b:2", "b:3"]);
    expect(sequence([hint("a", 1)], ["a"])).toEqual([]);
  });

  it("starts with what the others depend on, even from another question", () => {
    const hints = [
      hint("late", 1, { needsFacts: ["key"] }),
      hint("key", 9, { questionId: "other" }),
      hint("unrelated", 2, { questionId: "other" }),
    ];
    expect(sequence(hints).slice(0, 4)).toEqual(["key:1", "key:2", "key:3", "late:1"]);
    expect(sequence(hints)).not.toContain("unrelated:1");
    // Once the late fact is known, nobody needs what led to it.
    expect(sequence(hints, ["late"])).toEqual([]);
  });

  it("ends even when facts wait for each other", () => {
    expect(
      sequence([hint("a", 1, { needsFacts: ["b"] }), hint("b", 2, { needsFacts: ["a"] })]),
    ).toEqual([]);
  });
});

const CASE = "smoke-case";
const packed = await buildCase(source, { kdfIterations: 1 });
let count = 0;
let db: MysteryDatabase;
let hints: Hints;
let reports: Reports;
let investigation: Investigation;

beforeEach(async () => {
  count += 1;
  db = openDatabase(`hints-${String(count)}`);
  const clock = { take: () => 0 };
  const cases = createCases(db);
  await cases.importPackage(packed);
  await cases.open(CASE);
  hints = createHints(db, clock);
  reports = createReports(db, clock);
  investigation = createInvestigation(db, createVfs(db), clock);
});

describe("hints of a case", () => {
  it("gives, records and keeps them, without announcing the hidden question", async () => {
    expect(await hints.take(CASE, "q-0001")).toBe("Olhe a pasta Documentos.");
    expect(await hints.take(CASE, "q-0001")).toBe("Abra leia-me.txt.");
    const listed = await hints.list(CASE);
    expect(listed?.["q-0001"]).toEqual({
      texts: ["Olhe a pasta Documentos.", "Abra leia-me.txt."],
      nextLevel: 3,
    });
    expect(Object.keys(listed ?? {})).toEqual(["q-0001", "q-0002", "q-0003"]);
    expect(await hints.take(CASE, "q-0004")).toBe("Olhe o pen drive.");
  });

  it("stops when the player finds the fact", async () => {
    await hints.take(CASE, "q-0001");
    await investigation.opened(`${CASE}:f-0002`);
    expect(await hints.take(CASE, "q-0001")).toBeNull();
    expect((await hints.list(CASE))?.["q-0001"]).toMatchObject({ nextLevel: null });
  });

  it("counts them in the report, and gives none in the realistic mode", async () => {
    await hints.take(CASE, "q-0001");
    await changePreferences(db, { difficulty: "realistic" });
    expect(await hints.list(CASE)).toBeNull();
    expect(await hints.take(CASE, "q-0001")).toBeNull();
    expect(await reports.submit(CASE)).toMatchObject({
      value: { hintsUsed: 1, difficulty: "realistic" },
    });
  });
});

describe("the relaxed mode", () => {
  it("lets the player go back to the case before closing it", async () => {
    await changePreferences(db, { difficulty: "relaxed" });
    expect(await reports.submit(CASE)).toEqual({ ok: false, error: { code: "NOT_CONFIRMED" } });
    expect(await reports.draft(CASE)).not.toBeNull();
    expect(await db.actions.count()).toBe(0);
    expect(await reports.submit(CASE, { isFinal: true })).toMatchObject({ ok: true });
    expect(await reports.draft(CASE)).toBeNull();
  });
});
