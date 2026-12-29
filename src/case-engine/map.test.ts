import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import fixture from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { openDatabase } from "../storage/database.ts";
import { createCases } from "./cases.ts";
import { createMaps } from "./map.ts";

const CASE = "smoke-case";

it("keeps the pins of the player, only while the case is open", async () => {
  const db = openDatabase("map-1");
  const cases = createCases(db);
  const maps = createMaps(db, { take: () => 0 });
  await cases.importPackage(await buildCase(fixture, { kdfIterations: 1 }));
  const pin = { id: "a", x: 10, y: 20, label: "Aqui" };
  await maps.savePin(CASE, pin);
  expect((await maps.read(CASE))?.pins).toEqual([]);

  await cases.open(CASE);
  expect((await cases.active())?.features).toContain("map");
  await maps.savePin(CASE, pin);
  await maps.savePin(CASE, { ...pin, id: "b" });
  await maps.savePin(CASE, { ...pin, label: "Ali" });
  await maps.removePin(CASE, "b");
  expect((await maps.read(CASE))?.pins).toEqual([{ ...pin, label: "Ali" }]);
  expect((await maps.read(CASE))?.map.places.length).toBeGreaterThan(0);
  expect(await maps.read("other")).toBeNull();
});

it("refuses a map with something outside it", async () => {
  const broken = structuredClone(fixture);
  const place = broken.map?.places[0];
  if (!place) throw new Error();
  place.x = 99_999;
  await expect(buildCase(broken, { kdfIterations: 1 })).rejects.toThrow("outside the map");
});
