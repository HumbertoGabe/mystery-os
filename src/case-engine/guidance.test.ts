import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { createInvestigation, type Investigation } from "../services/evidence/investigation.ts";
import { changePreferences } from "../services/settings/preferences.ts";
import { createVfs } from "../services/vfs/vfs.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createCases, type Cases } from "./cases.ts";
import { createGuidance, followPace, STALL_MS, suggestQuestion, type Guidance } from "./guidance.ts";
import { createHints, type Hints } from "./hints.ts";
import { createReports } from "./reports.ts";

const CASE = "smoke-case";
const packed = await buildCase(source, { kdfIterations: 1 });
let count = 0;
let db: MysteryDatabase;
let cases: Cases;
let hints: Hints;
let investigation: Investigation;
let guidance: Guidance;

beforeEach(async () => {
  count += 1;
  db = openDatabase(`guidance-${String(count)}`);
  cases = createCases(db);
  await cases.importPackage(packed);
  await cases.open(CASE);
  const clock = { take: () => 0 };
  hints = createHints(db, clock);
  investigation = createInvestigation(db, createVfs(db), clock);
  guidance = createGuidance(db, hints);
});

const unopenedFiles = async () => (await guidance.get(CASE))?.places[0]?.files;

describe("guidance", () => {
  it("lists the questions in sight with what was already asked", async () => {
    await hints.take(CASE, "q-0001");
    const guide = await guidance.get(CASE);
    expect(guide?.hints).toBe("ready");
    expect(guide?.questions.map(({ id }) => id)).toEqual(["q-0001", "q-0002", "q-0003"]);
    expect(guide?.questions[0]).toMatchObject({
      texts: ["Olhe a pasta Documentos."],
      nextLevel: 2,
    });
  });

  it("says why there are no hints", async () => {
    await changePreferences(db, { difficulty: "realistic" });
    expect(await guidance.get(CASE)).toMatchObject({ hints: "off", questions: [] });
    await changePreferences(db, { difficulty: "normal" });
    await db.cases.where("id").equals(CASE).modify((stored) => {
      stored.content.hints = [];
    });
    expect(await guidance.get(CASE)).toMatchObject({ hints: "none", questions: [] });
  });

  it("has nothing to say about a case that is closed or not open", async () => {
    await createReports(db, { take: () => 0 }).submit(CASE, { isFinal: true });
    expect(await guidance.get(CASE)).toBeNull();
    expect(await guidance.get("other")).toBeNull();
  });

  it("counts a file until it is opened or examined, only once", async () => {
    const before = await unopenedFiles();
    expect(before).toBeGreaterThan(2);
    await investigation.opened(`${CASE}:f-0002`);
    await investigation.opened(`${CASE}:f-0002`);
    expect(await unopenedFiles()).toBe((before ?? 0) - 1);
    expect(await guidance.examined(CASE)).toEqual(["f-0002"]);
    await investigation.collect(`${CASE}:f-0002`);
    expect(await unopenedFiles()).toBe((before ?? 0) - 1);
  });

  it("does not count what is hidden, nor devices that did not arrive", async () => {
    const guide = await guidance.get(CASE);
    expect(guide?.places.map(({ name }) => name)).toEqual(["Notebook de teste"]);
    const visible = await unopenedFiles();
    await db.entries
      .filter(({ id, kind }) => id.startsWith(`${CASE}:`) && kind === "directory")
      .modify((entry) => {
        if (entry.parentId !== null) entry.isHidden = true;
      });
    expect(await unopenedFiles()).toBeLessThan(visible ?? 0);
  });

  it("counts messages of the devices until they are opened", async () => {
    const guide = await guidance.get(CASE);
    expect(guide?.places[0]).toMatchObject({ mails: 2, chats: 1 });
    const mailIds = (await db.cases.get(CASE))?.content.mail.map(({ id }) => id) ?? [];
    await investigation.openedMessages(CASE, mailIds);
    expect((await guidance.get(CASE))?.places[0]).toMatchObject({ mails: 0, chats: 1 });
  });
});

describe("suggestQuestion", () => {
  const question = (id: string, nextLevel: 1 | 2 | 3 | null) => ({ id, text: "", texts: [], nextLevel });

  it("prefers the vaguest hint, in the order of the report, and never the answer", () => {
    expect(suggestQuestion([question("a", 2), question("b", 1), question("c", 1)])).toBe("b");
    expect(suggestQuestion([question("a", null), question("b", 2)])).toBe("b");
    expect(suggestQuestion([question("a", 3), question("b", null)])).toBeNull();
  });
});

describe("followPace", () => {
  const pace = (steps: number, investigationMs: number, caseId = "a") => ({
    caseId,
    steps,
    investigationMs,
  });

  it("offers help once when nothing new was found for a while", () => {
    let state = followPace(undefined, pace(3, 0));
    expect(state.isStalled).toBe(false);
    state = followPace(state, pace(3, STALL_MS - 1));
    expect(state.isStalled).toBe(false);
    state = followPace(state, pace(3, STALL_MS));
    expect(state.isStalled).toBe(true);
    state = followPace(state, pace(3, STALL_MS * 5));
    expect(state.isStalled).toBe(false);
  });

  it("starts counting again with each discovery, and in another case", () => {
    const first = followPace(undefined, pace(3, 0));
    const found = followPace(first, pace(4, STALL_MS));
    expect(found.isStalled).toBe(false);
    expect(followPace(found, pace(4, STALL_MS * 2)).isStalled).toBe(true);
    expect(followPace(first, pace(3, STALL_MS * 9, "b")).isStalled).toBe(false);
  });
});

describe("pace", () => {
  it("moves with discoveries and hints, not with opening the same thing again", async () => {
    const steps = async () => (await guidance.pace(CASE))?.steps ?? 0;
    const start = await steps();
    await investigation.opened(`${CASE}:f-0002`);
    const opened = await steps();
    expect(opened).toBeGreaterThan(start);
    await investigation.opened(`${CASE}:f-0002`);
    expect(await steps()).toBe(opened);
    await hints.take(CASE, "q-0002");
    expect(await steps()).toBeGreaterThan(opened);
    await changePreferences(db, { difficulty: "realistic" });
    expect(await guidance.pace(CASE)).toBeNull();
  });
});
