import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { addCard, addLink, emptyBoard, updateLink, type Board } from "../services/board/board.ts";
import { createInvestigation, type Investigation } from "../services/evidence/investigation.ts";
import { createVfs } from "../services/vfs/vfs.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createBoards, type Boards } from "./boards.ts";
import { createCases, type Cases } from "./cases.ts";
import { createReports } from "./reports.ts";

const CASE = "smoke-case";
const packed = await buildCase(source, { kdfIterations: 1 });
const clock = { take: () => 0 };
let db: MysteryDatabase;
let cases: Cases;
let boards: Boards;
let investigation: Investigation;
let count = 0;

beforeEach(async () => {
  count += 1;
  db = openDatabase(`boards-${String(count)}`);
  cases = createCases(db);
  boards = createBoards(db, clock);
  investigation = createInvestigation(db, createVfs(db), clock);
  await cases.importPackage(packed);
  await cases.open(CASE);
});

afterEach(async () => {
  await db.delete();
});

const collect = async (itemId: string) => {
  const result = await investigation.collect(`${CASE}:${itemId}`);
  if (!result.ok) throw new Error(result.error.code);
  return result.value.evidence.id;
};
const noteCard = { id: "n", x: 1, y: 2, kind: "note", text: "Quem?" } as const;
const pin = (board: Board, evidenceId: string) =>
  addCard(board, { id: evidenceId, x: 0, y: 0, kind: "evidence", evidenceId });
const contradict = (one: string, other: string) => (board: Board) =>
  updateLink(addLink(pin(pin(board, one), other), { id: "l", from: one, to: other }), "l", {
    kind: "contradiction",
  });
const titles = async () => (await cases.active())?.notices.map(({ title }) => title);

it("keeps the board with the progress, until the case is reset", async () => {
  expect(await boards.read(CASE)).toEqual(emptyBoard);
  const board = await boards.change(CASE, (now) => addCard(now, noteCard));
  expect(board?.cards).toEqual([noteCard]);
  expect(await boards.read(CASE)).toEqual(board);
  await cases.reset(CASE);
  expect(await boards.read(CASE)).toEqual(emptyBoard);
});

it("changes nothing in a case that is closed or not open", async () => {
  await createReports(db, clock).submit(CASE, { isFinal: true });
  expect(await boards.change(CASE, (now) => addCard(now, noteCard))).toBeNull();
  expect(await boards.change("other", (now) => addCard(now, noteCard))).toBeNull();
  expect(await boards.read(CASE)).toEqual(emptyBoard);
});

it("goes on with a case that closed unproven and showed no resolution", async () => {
  await db.cases.toCollection().modify(({ content }) => {
    delete content.report.resolution;
  });
  await createReports(db, clock).submit(CASE, { isFinal: true });
  const board = await boards.change(CASE, (now) => addCard(now, noteCard));
  expect(board?.cards).toEqual([noteCard]);
  expect(await cases.active()).toMatchObject({ status: "active" });
});

it("lets go of evidence that was removed", async () => {
  const id = await collect("f-0002");
  await boards.change(CASE, (now) => pin(now, id));
  await investigation.remove(id);
  expect(await boards.read(CASE)).toEqual(emptyBoard);
});

it("the case answers once to the contradiction that matters, and is silent about others", async () => {
  const [text, photo, table] = [
    await collect("f-0002"),
    await collect("f-0006"),
    await collect("f-0003"),
  ];
  await boards.change(CASE, contradict(text, table));
  expect(await titles()).toEqual([]);
  await boards.change(CASE, () => emptyBoard);
  await boards.change(CASE, contradict(photo, text));
  expect(await titles()).toEqual(["Contradição de teste"]);
  await boards.change(CASE, () => emptyBoard);
  await boards.change(CASE, contradict(text, photo));
  expect(await titles()).toEqual(["Contradição de teste"]);
});
