import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createCases, type Cases } from "./cases.ts";
import { createMiniGames, type MiniGames } from "./minigames.ts";

const packed = await buildCase(source, { kdfIterations: 1 });
const bytes = new Uint8Array([1, 2, 3]);
let db: MysteryDatabase;
let cases: Cases;
let games: MiniGames;
let count = 0;

beforeEach(async () => {
  count += 1;
  db = openDatabase(`minigames-${String(count)}`);
  cases = createCases(db);
  games = createMiniGames(db);
  await cases.importPackage(packed);
});

afterEach(async () => {
  await db.delete();
});

it("asks once for each content and kind, until the case is reset", async () => {
  await cases.open("smoke-case");
  expect(await games.isSolved("extract", bytes)).toBe(false);
  await games.solve("extract", bytes);
  await games.solve("extract", bytes);
  // A copy has the same bytes.
  expect(await games.isSolved("extract", bytes.slice())).toBe(true);
  expect(await games.isSolved("decode", bytes)).toBe(false);
  expect(await games.isSolved("extract", new Uint8Array([1]))).toBe(false);
  expect(await games.solvedCount("extract")).toBe(1);
  expect(await games.solvedCount("decode")).toBe(0);
  await cases.reset("smoke-case");
  await cases.open("smoke-case");
  expect(await games.isSolved("extract", bytes)).toBe(false);
});

it("remembers nothing without an open case", async () => {
  await games.solve("decode", bytes);
  expect(await games.isSolved("decode", bytes)).toBe(false);
  expect(await games.solvedCount("decode")).toBe(0);
});
