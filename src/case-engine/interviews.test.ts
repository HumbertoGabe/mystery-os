import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { plain } from "../../fixtures/smoke-case/plain.ts";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { createInvestigation, type Investigation } from "../services/evidence/investigation.ts";
import { createVfs } from "../services/vfs/vfs.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createCases, type Cases } from "./cases.ts";
import { createInterviews, type Interviews } from "./interviews.ts";
import { createReports } from "./reports.ts";

const CASE = "smoke-case";
const ONE = "iv-0001";
const own = structuredClone(source);
own.rules = [
  {
    id: "r-0001",
    when: { type: "opened", targetId: "st-0002" },
    then: [{ type: "revealInterview", interviewId: "iv-0002" }],
  },
];
own.interviews = [
  {
    id: ONE,
    name: "Pessoa Dois",
    description: "Teste",
    greeting: "Pode perguntar.",
    topics: [
      {
        id: "tp-0001",
        question: "Recebeu a tabela?",
        statements: [{ id: "st-0001", text: "Não recebi." }],
      },
      {
        id: "tp-0002",
        question: "E o pedido?",
        needs: { type: "opened", targetId: "st-0002" },
        statements: [{ id: "st-0003", text: "Era o 7788." }],
      },
    ],
    confrontations: [
      {
        id: "cf-0001",
        statementId: "st-0001",
        accepts: ["m-0002"],
        statements: [{ id: "st-0002", text: "Está bem, recebi." }],
      },
    ],
    deflections: ["Não vejo relação.", "E daí?"],
    goodbye: "Chega por hoje.",
  },
  {
    id: "iv-0002",
    name: "Pessoa Um",
    description: "Teste",
    startsHidden: true,
    greeting: "Olá.",
    topics: [
      { id: "tp-0003", question: "Tudo bem?", statements: [{ id: "st-0004", text: "Tudo." }] },
    ],
    confrontations: [],
    deflections: ["Não."],
    goodbye: "Tchau.",
  },
];
const packed = await buildCase(own, { kdfIterations: 1 });

let count = 0;
let db: MysteryDatabase;
let cases: Cases;
let investigation: Investigation;
let interviews: Interviews;

beforeEach(async () => {
  count += 1;
  db = openDatabase(`interviews-${String(count)}`);
  const clock = { take: () => 0 };
  cases = createCases(db);
  investigation = createInvestigation(db, createVfs(db), clock);
  interviews = createInterviews(db, clock);
  await cases.importPackage(packed);
  await cases.open(CASE);
});

const save = async (itemId: string) => {
  const saved = await investigation.collectMessage(CASE, itemId);
  if (!saved.ok) throw new Error(saved.error.code);
  return saved.value.evidence.id;
};
const first = async () => {
  const [one] = await interviews.list(CASE);
  if (!one) throw new Error();
  return one;
};

describe("interviews", () => {
  it("answers a question once, and keeps what was said", async () => {
    expect((await first()).topics).toMatchObject([{ id: "tp-0001", isAsked: false }]);
    await interviews.ask(CASE, ONE, "tp-0001");
    await interviews.ask(CASE, ONE, "tp-0001");
    const { topics, lines } = await first();
    expect(topics).toMatchObject([{ id: "tp-0001", isAsked: true }]);
    expect(lines).toEqual([
      { kind: "said", text: "Pode perguntar." },
      { kind: "question", text: "Recebeu a tabela?" },
      { kind: "statement", id: "st-0001", text: "Não recebi." },
    ]);
  });

  it("does not ask what is not offered yet", async () => {
    await interviews.ask(CASE, ONE, "tp-0002");
    expect((await first()).lines).toHaveLength(1);
  });

  it("changes the story for the right proof on the right statement", async () => {
    await interviews.ask(CASE, ONE, "tp-0001");
    const proof = await save("m-0002");
    expect(await interviews.show(CASE, ONE, "st-0001", proof)).toBe("right");
    expect(await interviews.show(CASE, ONE, "st-0001", proof)).toBe("repeated");
    const { topics, lines } = await first();
    expect(topics.map(({ id }) => id)).toEqual(["tp-0001", "tp-0002"]);
    expect(lines.slice(-2)).toEqual([
      { kind: "shown", number: 1, title: "Re: Planilha de teste", about: "Não recebi." },
      { kind: "statement", id: "st-0002", text: "Está bem, recebi." },
    ]);
    // The rule about the new statement brought another person.
    expect((await interviews.list(CASE)).map(({ id }) => id)).toEqual([ONE, "iv-0002"]);
    expect((await cases.active())?.notices.at(-1)?.title).toBe("Mais alguém para ouvir");
  });

  it("ends after three wrong proofs, and can always start again", async () => {
    await interviews.ask(CASE, ONE, "tp-0001");
    const wrong = [await save("m-0001"), await save("m-0101"), await save("m-0102")];
    const [one = "", two = "", three = ""] = wrong;
    expect(await interviews.show(CASE, ONE, "st-0001", one)).toBe("wrong");
    // The same mistake does not count twice.
    expect(await interviews.show(CASE, ONE, "st-0001", one)).toBe("repeated");
    expect(await first()).toMatchObject({ patience: 2, isAway: false });
    await interviews.show(CASE, ONE, "st-0001", two);
    await interviews.show(CASE, ONE, "st-0001", three);
    expect(await first()).toMatchObject({ patience: 0, isAway: true });
    expect((await first()).lines.at(-1)).toEqual({ kind: "said", text: "Chega por hoje." });

    const proof = await save("m-0002");
    expect(await interviews.show(CASE, ONE, "st-0001", proof)).toBeNull();
    await interviews.callBack(CASE, ONE);
    expect(await first()).toMatchObject({ patience: 3, isAway: false });
    expect(await interviews.show(CASE, ONE, "st-0001", proof)).toBe("right");

    const reports = createReports(db, { take: () => 0 });
    const closed = await reports.submit(CASE, { isFinal: true });
    expect(closed.ok && closed.value.interruptedInterviews).toBe(1);
  });

  it("keeps a statement as evidence, only after hearing it", async () => {
    const early = await investigation.collectMessage(CASE, "st-0001");
    expect(early.ok).toBe(false);
    await interviews.ask(CASE, ONE, "tp-0001");
    const [evidence] = await Promise.all([save("st-0001")]);
    expect(await investigation.list(CASE)).toMatchObject([
      { title: "Pessoa Dois: Não recebi.", source: { kind: "statement", deviceId: ONE } },
    ]);
    expect((await investigation.custody(evidence))?.deviceName).toBe("Depoimento de Pessoa Dois");
  });

  it("stops when the case is over", async () => {
    await db.progress.update(CASE, { status: "closed" });
    await interviews.ask(CASE, ONE, "tp-0001");
    expect((await first()).lines).toHaveLength(1);
  });

  it("asks before losing what was said to a new version", async () => {
    await interviews.ask(CASE, ONE, "tp-0001");
    const next = plain(own);
    next.manifest.version = "9.0.0";
    const result = await cases.importPackage(await buildCase(next, { kdfIterations: 1 }));
    expect(result).toMatchObject({ ok: false, error: { code: "RESET_REQUIRED" } });
  });
});
