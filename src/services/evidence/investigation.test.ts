import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import source from "../../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../../tools/case-builder/build.ts";
import { caseFolderId, createCases, type Cases } from "../../case-engine/cases.ts";
import { createReports, type Reports } from "../../case-engine/reports.ts";
import { openDatabase, WORKSTATION, type MysteryDatabase } from "../../storage/database.ts";
import { derivedItemId, sha256 } from "../crypto/hash.ts";
import { createVfs, type Vfs } from "../vfs/vfs.ts";
import { createInvestigation, type Investigation } from "./investigation.ts";

const CASE = "smoke-case";
const packed = await buildCase(source, { kdfIterations: 1 });
const folderId = caseFolderId(CASE);

let db: MysteryDatabase;
let vfs: Vfs;
let cases: Cases;
let investigation: Investigation;
let reports: Reports;
let pendingMs = 0;
let count = 0;

beforeEach(async () => {
  count += 1;
  pendingMs = 0;
  db = openDatabase(`investigation-${String(count)}`);
  vfs = createVfs(db);
  cases = createCases(db);
  const clock = {
    take: () => {
      const taken = pendingMs;
      pendingMs = 0;
      return taken;
    },
  };
  investigation = createInvestigation(db, vfs, clock);
  reports = createReports(db, clock);
  await cases.importPackage(packed);
  await cases.open(CASE);
});

afterEach(async () => {
  await db.delete();
});

const item = (id: string) => `${CASE}:${id}`;

function ok<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}

async function pathId(path: string) {
  return ok(await vfs.resolvePath(WORKSTATION.volumeId, path)).id;
}

const inFolder = (path: string) => pathId(`/Casos/Caso de teste/${path}`);

/** Extracts the disguised ZIP and opens the protected file inside. */
async function openSecret() {
  ok(await investigation.extract(item("f-0007")));
  const locked = await inFolder("imagem/interno/segredo.cofre");
  return ok(await investigation.unlock(locked, "aguia 7"));
}

describe("collecting", () => {
  it("saves a device file with its hash, device and custody", async () => {
    pendingMs = 61_000;
    const { evidence, isNew, isModified } = ok(await investigation.collect(item("f-0002")));
    expect({ isNew, isModified }).toEqual({ isNew: true, isModified: false });
    expect(evidence).toMatchObject({
      number: 1,
      title: "leia-me.txt",
      source: { kind: "file", itemId: "f-0002", deviceId: "dev-0001" },
      sha256: await sha256(new TextEncoder().encode("Arquivo de texto de teste.\n")),
      investigationMs: 61_000,
    });
    const custody = await investigation.custody(evidence.id);
    expect(custody?.deviceName).toBe("Notebook de teste");
    expect(custody?.log.map(({ action }) => action)).toEqual(["collected", "hashed"]);
  });

  it("does not repeat an item, whether from the device or from a copy", async () => {
    const copy = ok(await investigation.copy(item("f-0002"), folderId, "minha cópia.txt"));
    const first = ok(await investigation.collect(copy.id));
    const second = ok(await investigation.collect(item("f-0002")));
    expect(first.evidence.title).toBe("leia-me.txt");
    expect(second).toMatchObject({ isNew: false, evidence: { id: first.evidence.id } });
    expect(await investigation.list(CASE)).toHaveLength(1);
  });

  it("saves the original when the copy was changed", async () => {
    const copy = ok(await investigation.copy(item("f-0002"), folderId, "a.txt"));
    await vfs.write(copy.id, new TextEncoder().encode("outra coisa"));
    const { evidence, isModified } = ok(await investigation.collect(copy.id));
    expect(isModified).toBe(true);
    expect(evidence.sha256).toBe(
      await sha256(new TextEncoder().encode("Arquivo de texto de teste.\n")),
    );
  });

  it("includes what was done before collecting", async () => {
    await investigation.copy(item("f-0006"), folderId, "foto.jpg");
    await investigation.analyzed(item("f-0006"), "metadata");
    await investigation.analyzed(item("f-0006"), "metadata");
    const { evidence } = ok(await investigation.collect(item("f-0006")));
    const custody = await investigation.custody(evidence.id);
    expect(custody?.log.map(({ action, tool }) => tool ?? action)).toEqual([
      "copied",
      "metadata",
      "collected",
      "hashed",
    ]);
    const sequences = custody?.log.map(({ sequence }) => sequence) ?? [];
    expect(sequences).toEqual([...sequences].sort((a, b) => a - b));
    expect(new Set(sequences).size).toBe(sequences.length);
  });

  it("refuses the player's own files, folders and cases that are not open", async () => {
    const own = ok(await vfs.createFile(folderId, "nota.txt", new Uint8Array()));
    expect(await investigation.collect(own.id)).toMatchObject({ error: { code: "NO_ORIGIN" } });
    expect(await investigation.collect(folderId)).toMatchObject({ error: { code: "WRONG_KIND" } });
    const copy = ok(await investigation.copy(item("f-0002"), WORKSTATION.documentsId, "a.txt"));
    await cases.reset(CASE);
    expect(await investigation.collect(copy.id)).toMatchObject({
      error: { code: "CASE_NOT_OPEN" },
    });
  });

  it("keeps findings once, and notes and tags", async () => {
    const finding = { tool: "metadata" as const, label: "Data", value: "2026:02:27 22:41:09" };
    ok(await investigation.addFinding(item("f-0006"), finding));
    const { evidence } = ok(await investigation.addFinding(item("f-0006"), finding));
    expect(evidence.findings).toEqual([finding]);
    await investigation.annotate(evidence.id, { description: "Nota", tags: ["foto"] });
    expect(await investigation.list(CASE)).toMatchObject([{ description: "Nota", tags: ["foto"] }]);
    await investigation.removeFinding(evidence.id, 0);
    expect(await investigation.list(CASE)).toMatchObject([{ findings: [] }]);
  });

  it("keeps findings on a message, but only while the case is open", async () => {
    const { evidence } = ok(await investigation.collectMessage(CASE, "m-0001"));
    const finding = { tool: "decoder" as const, label: "Base64", value: "Olá" };
    ok(await investigation.addFindingTo(evidence.id, finding));
    ok(await investigation.addFindingTo(evidence.id, finding));
    expect(await investigation.list(CASE)).toMatchObject([{ findings: [finding] }]);
    expect(await investigation.addFindingTo("none", finding)).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });

  it("never reuses the number of removed evidence", async () => {
    const { evidence } = ok(await investigation.collect(item("f-0002")));
    await reports.saveAnswer({
      caseId: CASE,
      questionId: "q-0001",
      explanation: "",
      evidenceIds: [evidence.id],
    });
    await investigation.remove(evidence.id);
    expect((await reports.draft(CASE))?.answers).toMatchObject([{ evidenceIds: [] }]);
    expect(ok(await investigation.collect(item("f-0002"))).evidence.number).toBe(2);
  });
});

describe("derived items", () => {
  it("extracts a disguised ZIP by its bytes, with stable IDs", async () => {
    const directory = ok(await investigation.extract(item("f-0007")));
    expect(directory).toMatchObject({ name: "imagem", parentId: folderId });
    const file = ok(await vfs.get(await inFolder("imagem/interno/segredo.cofre")));
    const id = await derivedItemId("f-0007", "extract", "interno/segredo.cofre");
    expect(file.kind === "file" && file.origin).toMatchObject({
      itemId: item(id),
      parentItemId: item("f-0007"),
      method: "extract",
      innerPath: "interno/segredo.cofre",
    });
    expect(ok(await investigation.extract(item("f-0007"))).name).toBe("imagem (2)");
  });

  it("opens the protected file and saves it with its chain back to the device", async () => {
    const opened = await openSecret();
    expect(opened.name).toBe("codigo.txt");
    const { evidence } = ok(await investigation.collect(opened.id));
    const expected = await derivedItemId(
      await derivedItemId("f-0007", "extract", "interno/segredo.cofre"),
      "decrypt",
    );
    expect(evidence.source).toEqual({ kind: "file", itemId: expected, deviceId: "dev-0001" });
    const custody = await investigation.custody(evidence.id);
    expect(custody?.chain.map(({ name }) => name)).toEqual([
      "imagem.jpg",
      "segredo.cofre",
      "codigo.txt",
    ]);
    expect(custody?.log.map(({ action }) => action)).toEqual([
      "extracted",
      "decrypted",
      "collected",
      "hashed",
    ]);
  });

  it("explains the same for a wrong password, damage aside, and changes nothing", async () => {
    ok(await investigation.extract(item("f-0007")));
    const locked = await inFolder("imagem/interno/segredo.cofre");
    const count = await db.entries.count();
    const actions = await db.actions.count();
    for (const password of ["", "errada", "Águia 8"]) {
      expect(await investigation.unlock(locked, password)).toEqual({
        ok: false,
        error: { code: "WRONG_PASSWORD" },
      });
    }
    expect(await db.entries.count()).toBe(count);
    expect(await db.actions.count()).toBe(actions);
    expect(await investigation.passwords(CASE)).toEqual([]);
  });

  it("remembers passwords that worked and those the player adds", async () => {
    await openSecret();
    await investigation.addPassword(CASE, "outra");
    await investigation.addPassword(CASE, "outra");
    expect(await investigation.passwords(CASE)).toEqual(["aguia 7", "outra"]);
    await investigation.removePassword(CASE, "outra");
    expect(await investigation.passwords(CASE)).toEqual(["aguia 7"]);
  });

  it("refuses files that are neither archives nor protected", async () => {
    expect(await investigation.extract(item("f-0002"))).toMatchObject({
      error: { code: "NOT_AN_ARCHIVE" },
    });
    expect(await investigation.unlock(item("f-0002"), "x")).toMatchObject({
      error: { code: "NOT_PROTECTED" },
    });
  });

  it("stores nothing when saving fails halfway", async () => {
    const before = await db.entries.count();
    let written = 0;
    db.blobs.hook("creating", () => {
      written += 1;
      if (written === 2) throw new DOMException("full", "QuotaExceededError");
    });
    expect(await investigation.extract(item("f-0007"))).toMatchObject({
      error: { code: "QUOTA_EXCEEDED" },
    });
    expect(await db.entries.count()).toBe(before);
    expect(await db.derived.count()).toBe(0);
    expect(await db.actions.count()).toBe(0);
  });

  it("still knows a file kept outside the case folder after a reset", async () => {
    const opened = await openSecret();
    ok(await vfs.move(opened.id, WORKSTATION.documentsId));
    await cases.reset(CASE);
    await cases.open(CASE);
    const { evidence } = ok(await investigation.collect(opened.id));
    const custody = await investigation.custody(evidence.id);
    expect(custody?.chain).toHaveLength(3);
    expect(custody?.log.map(({ action }) => action)).toEqual(["collected", "hashed"]);
  });
});

describe("reporting", () => {
  const answer = (questionId: string, value: string, evidenceIds: string[] = []) =>
    reports.saveAnswer({
      caseId: CASE,
      questionId,
      answer: value,
      explanation: "",
      evidenceIds,
    });

  it("closes the case with a complete report that survives a reset", async () => {
    const first = ok(await investigation.collect(item("f-0002"))).evidence.id;
    const second = ok(await investigation.collect((await openSecret()).id)).evidence.id;
    await answer("q-0001", "o-0002", [first]);
    await answer("q-0002", "1234", [second]);
    pendingMs = 5000;
    const report = ok(await reports.submit(CASE, { isFinal: true }));
    expect(report).toMatchObject({
      title: "Caso de teste",
      hiddenQuestions: 0,
      ending: { title: "Final certo", isProven: true },
    });
    expect(report.investigationMs).toBeGreaterThanOrEqual(5000);
    expect(report.questions.map(({ result }) => result)).toEqual([
      "proven",
      "proven",
      "unconfirmed",
      "unconfirmed",
    ]);
    expect(report.method.filter(({ action }) => action === "reported")).toHaveLength(2);
    expect(await cases.list()).toMatchObject([{ status: "closed" }]);

    expect(await reports.submit(CASE)).toMatchObject({ error: { code: "CASE_CLOSED" } });
    expect(await investigation.collect(item("f-0006"))).toMatchObject({
      error: { code: "CASE_CLOSED" },
    });
    await cases.reset(CASE);
    expect(await reports.closed()).toEqual([report]);
  });

  it("shows the player nothing about the accepted answers", async () => {
    const draft = await reports.draft(CASE);
    expect(draft?.questions).toHaveLength(3);
    expect(JSON.stringify(draft)).not.toMatch(/salt|digests|acceptedEvidence|minimumEvidence/);
  });

  it("counts hidden questions without naming them, and treats them as unanswered", async () => {
    await db.cases.toCollection().modify(({ content }) => {
      const [question] = content.report.questions;
      if (question) question.startsHidden = true;
    });
    expect((await reports.draft(CASE))?.questions).toHaveLength(2);
    await answer("q-0001", "o-0001");
    const report = ok(await reports.submit(CASE, { isFinal: true }));
    expect(report).toMatchObject({ hiddenQuestions: 2, ending: { title: "Fim do teste" } });
    expect(report.questions).toHaveLength(2);
  });
});

it("adds investigation time only to the open case", async () => {
  pendingMs = 1000;
  await investigation.saveTime();
  expect((await db.progress.get(CASE))?.investigationMs).toBe(1000);
  await cases.reset(CASE);
  pendingMs = 1000;
  await investigation.saveTime();
  expect(await db.progress.count()).toBe(0);
});

describe("reactions", () => {
  const usb = item("vol-0002");
  const isMounted = async () => ok(await vfs.volumes()).some(({ id }) => id === usb);

  it("gives a device and a question once the protected file opens, only once", async () => {
    expect(await isMounted()).toBe(false);
    await openSecret();
    expect(await isMounted()).toBe(true);
    expect((await reports.draft(CASE))?.questions).toHaveLength(4);
    const notices = [
      { title: "Aviso de teste", body: "O arquivo protegido foi aberto." },
      { title: "Novo dispositivo", body: "Pen drive de teste" },
      { title: "Novo quesito no laudo", body: "O que está escrito na etiqueta do pen drive?" },
      {
        title: "Novo e-mail para você",
        body: "Cliente de teste <cliente@teste.example>: Pen drive encontrado",
      },
    ];
    expect(await cases.active()).toMatchObject({ notices });
    ok(await investigation.unlock(await inFolder("imagem/interno/segredo.cofre"), "aguia 7"));
    expect(await cases.active()).toMatchObject({ notices });

    await cases.reset(CASE);
    await cases.open(CASE);
    expect(await isMounted()).toBe(false);
    expect(await cases.active()).toMatchObject({ notices: [] });
  });

  it.each([
    ["opened", { type: "opened", targetId: "f-0002" }, () => investigation.opened(item("f-0002"))],
    [
      "analyzed",
      { type: "analyzed", targetId: "f-0006", tool: "metadata" },
      () => investigation.analyzed(item("f-0006"), "metadata"),
    ],
    [
      "saved",
      { type: "evidenceSaved", targetId: "f-0002" },
      () => investigation.collect(item("f-0002")),
    ],
  ] as const)("reacts to an item that was %s", async (_name, when, act) => {
    await db.cases.toCollection().modify(({ content }) => {
      content.rules = [{ id: "r-0009", when, then: [{ type: "notify", title: "Oi", body: "" }] }];
    });
    await investigation.opened(item("f-0003"));
    expect((await cases.active())?.notices).toEqual([]);
    await act();
    expect((await cases.active())?.notices).toEqual([{ title: "Oi", body: "" }]);
  });
});

describe("what is new", () => {
  const news = async () => {
    const active = await cases.active();
    return {
      devices: active?.devices.filter(({ isNew }) => isNew).map(({ id }) => id),
      questions: active?.newQuestionIds,
    };
  };

  it("says where each notice leads, and marks what arrived until it is seen", async () => {
    expect(await news()).toEqual({ devices: [], questions: [] });
    await openSecret();
    expect((await cases.active())?.notices.map(({ target }) => target)).toEqual([
      undefined,
      { kind: "device", id: "dev-0002" },
      { kind: "question", id: "q-0004" },
      { kind: "mail", id: "m-0003" },
    ]);
    expect(await news()).toEqual({ devices: ["dev-0002"], questions: ["q-0004"] });

    await cases.markSeen(CASE, ["dev-0002"]);
    expect(await news()).toEqual({ devices: [], questions: ["q-0004"] });
    await cases.markSeen(CASE, ["q-0004", "unknown"]);
    expect(await news()).toEqual({ devices: [], questions: [] });
  });

  it("has nothing new in progress saved before the marks existed", async () => {
    await openSecret();
    await db.progress.toCollection().modify((progress) => {
      delete progress.unseenIds;
    });
    expect(await news()).toEqual({ devices: [], questions: [] });
    await cases.markSeen(CASE, ["dev-0002"]);
    await investigation.opened(item("f-0101"));
    expect(await news()).toEqual({ devices: ["dev-0003"], questions: [] });
  });
});

describe("crops and notes", () => {
  it("keeps a crop once, and carries it into the report", async () => {
    const image = "data:image/jpeg;base64,AAAA";
    const { evidence } = ok(await investigation.addCrop(item("f-0006"), image));
    await investigation.addCrop(item("f-0006"), image);
    await investigation.annotate(evidence.id, { crops: [{ label: "A placa", image }] });
    await reports.saveAnswer({
      caseId: CASE,
      questionId: "q-0003",
      explanation: "",
      evidenceIds: [evidence.id],
    });
    const report = ok(await reports.submit(CASE, { isFinal: true }));
    const reported = report.questions.flatMap((question) => question.evidence);
    expect(reported).toMatchObject([{ crops: [{ label: "A placa", image }] }]);
    expect(await investigation.addCrop(item("f-0006"), "other")).toMatchObject({ ok: false });
  });

  it("lists the notes of the player, without device files or trash", async () => {
    const text = new TextEncoder().encode("x");
    const note = ok(await vfs.createFile(WORKSTATION.documentsId, "nota.txt", text));
    ok(await vfs.createFile(WORKSTATION.documentsId, "dados.bin", text));
    ok(await investigation.copy(item("f-0002"), WORKSTATION.documentsId, "copia.txt"));
    expect(await investigation.notes()).toMatchObject([{ id: note.id }]);
    await vfs.trash(note.id);
    expect(await investigation.notes()).toEqual([]);
  });
});
