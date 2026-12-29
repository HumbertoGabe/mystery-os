import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { createInvestigation, type Investigation } from "../services/evidence/investigation.ts";
import { createVfs } from "../services/vfs/vfs.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createCases, type Cases } from "./cases.ts";
import { createReports } from "./reports.ts";
import { createRequests, type Requests } from "./requests.ts";

const CASE = "smoke-case";
const own = structuredClone(source);
own.rules = [
  {
    id: "r-0001",
    when: { type: "requestGranted", requestId: "rq-0001" },
    then: [
      { type: "addDevice", deviceId: "dev-0002" },
      { type: "revealRequest", requestId: "rq-0002" },
    ],
  },
];
const base = { recipient: "Setor de teste", description: "Pedido.", granted: "Sim.", denied: "Não." };
own.requests = [
  { ...base, id: "rq-0001", title: "Um", accepts: ["m-0001", "m-0002"], minimum: 2 },
  { ...base, id: "rq-0002", title: "Dois", accepts: ["m-0101"], minimum: 1, startsHidden: true },
];
const packed = await buildCase(own, { kdfIterations: 1 });

let count = 0;
let db: MysteryDatabase;
let cases: Cases;
let investigation: Investigation;
let requests: Requests;

beforeEach(async () => {
  count += 1;
  db = openDatabase(`requests-${String(count)}`);
  const clock = { take: () => 0 };
  cases = createCases(db);
  investigation = createInvestigation(db, createVfs(db), clock);
  requests = createRequests(db, clock);
  await cases.importPackage(packed);
  await cases.open(CASE);
});

const save = async (itemId: string) => {
  const saved = await investigation.collectMessage(CASE, itemId);
  if (!saved.ok) throw new Error(saved.error.code);
  return saved.value.evidence.id;
};

describe("requests", () => {
  it("is granted with enough proof, and the case reacts", async () => {
    const one = await save("m-0001");
    const two = await save("m-0002");
    const other = await save("m-0101");
    expect(await requests.send(CASE, "rq-0001", [one, other])).toBe("denied");
    expect(await requests.send(CASE, "rq-0001", [other, one])).toBe("repeated");
    expect(await requests.send(CASE, "rq-0001", [one, two])).toBe("granted");
    expect(await requests.send(CASE, "rq-0001", [one])).toBeNull();

    const list = await requests.list(CASE);
    expect(list.map(({ id }) => id)).toEqual(["rq-0001", "rq-0002"]);
    expect(list[0]).toMatchObject({
      isGranted: true,
      attempts: [
        { isGranted: false, reply: "Não.", evidence: [{ number: 1 }, { number: 3 }] },
        { isGranted: true, reply: "Sim.", evidence: [{ number: 1 }, { number: 2 }] },
      ],
    });
    const active = await cases.active();
    expect(active?.devices.map(({ id }) => id)).toContain("dev-0002");
    expect(active?.notices.map(({ title }) => title)).toContain("Novo pedido possível");
  });

  it("never says what would be accepted", async () => {
    const shown = JSON.stringify(await requests.list(CASE));
    expect(shown).not.toMatch(/accepts|minimum|Sim\.|Não\./);
  });

  it("does not take nothing, too much, or what belongs to nobody", async () => {
    const one = await save("m-0001");
    expect(await requests.send(CASE, "rq-0001", [])).toBeNull();
    expect(await requests.send(CASE, "rq-0001", ["x"])).toBeNull();
    expect(await requests.send(CASE, "rq-0002", [one])).toBeNull();
    // The same evidence twice is one proof.
    expect(await requests.send(CASE, "rq-0001", [one, one])).toBe("denied");
    const many = [one];
    for (const id of ["m-0002", "m-0101", "m-0102"]) many.push(await save(id));
    const files = await db.entries.toArray();
    for (const name of ["leia-me.txt", "guia.md"]) {
      const saved = await investigation.collect(files.find((file) => file.name === name)?.id ?? "");
      if (saved.ok) many.push(saved.value.evidence.id);
    }
    expect(many).toHaveLength(6);
    expect(await requests.send(CASE, "rq-0001", many)).toBeNull();
  });

  it("counts what was denied in the report", async () => {
    await requests.send(CASE, "rq-0001", [await save("m-0001")]);
    const closed = await createReports(db, { take: () => 0 }).submit(CASE, { isFinal: true });
    expect(closed.ok && closed.value.deniedRequests).toBe(1);
    expect(await requests.send(CASE, "rq-0001", [])).toBeNull();
  });
});
