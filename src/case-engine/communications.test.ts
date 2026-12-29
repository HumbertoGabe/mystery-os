import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import type { CaseSource } from "../../tools/case-builder/source.ts";
import { createInvestigation, type Investigation } from "../services/evidence/investigation.ts";
import { createVfs } from "../services/vfs/vfs.ts";
import { openDatabase } from "../storage/database.ts";
import { createCases, type Cases } from "./cases.ts";
import { createCommunications, type Communications } from "./communications.ts";

const CASE = "smoke-case";
let cases: Cases;
let investigation: Investigation;
let communications: Communications;
let count = 0;

async function install(changed: CaseSource = source) {
  await cases.importPackage(await buildCase(changed, { kdfIterations: 1 }));
}

beforeEach(() => {
  count += 1;
  const db = openDatabase(`communications-${String(count)}`);
  cases = createCases(db);
  investigation = createInvestigation(db, createVfs(db), { take: () => 0 });
  communications = createCommunications(db);
});

async function openVault() {
  await investigation.extract(`${CASE}:f-0007`);
  const folder = await createdFile("segredo.cofre");
  expect(await investigation.unlock(folder, "aguia 7")).toMatchObject({ ok: true });
}

async function createdFile(name: string): Promise<string> {
  const db = openDatabase(`communications-${String(count)}`);
  const entry = await db.entries.filter((one) => one.name === name).first();
  db.close();
  return entry?.id ?? "";
}

describe("mail", () => {
  it("needs an open case", async () => {
    await install();
    expect(await communications.mail()).toBeNull();
    expect(await communications.chats()).toBeNull();
  });

  it("shows the mailbox of a device, with files to open", async () => {
    await install();
    await cases.open(CASE);
    const [inbox, device] = (await communications.mail())?.mailboxes ?? [];
    expect(inbox).toMatchObject({ id: "inbox", messages: [] });
    expect(device).toMatchObject({ name: "Notebook de teste", timeZone: "America/Manaus" });
    expect(device?.messages.map(({ id }) => id)).toEqual(["m-0001", "m-0002"]);
    expect(device?.messages[0]?.attachments).toMatchObject([
      { id: `${CASE}:f-0003`, name: "tabela.csv" },
    ]);
  });

  it("receives the investigator's mail during the case, and loses it on reset", async () => {
    await install();
    await cases.open(CASE);
    await openVault();
    const inbox = async () => (await communications.mail())?.mailboxes[0]?.messages;
    expect(await inbox()).toMatchObject([
      { id: "m-0003", isNew: true, attachments: [{ name: "etiqueta.txt" }] },
    ]);
    await investigation.openedMessages(CASE, ["m-0003"]);
    expect(await inbox()).toMatchObject([{ isNew: false }]);
    await cases.reset(CASE);
    await cases.open(CASE);
    expect(await inbox()).toEqual([]);
  });

  it("can have a message waiting when the case starts", async () => {
    await install({
      ...source,
      rules: [
        {
          id: "r-0009",
          when: { type: "flag", name: "never", value: false },
          then: [{ type: "deliverToInbox", messageId: "m-0003" }],
        },
      ],
    });
    await cases.open(CASE);
    expect((await communications.mail())?.mailboxes[0]?.messages).toMatchObject([
      // The pen drive did not arrive, so neither did its file.
      { id: "m-0003", attachments: [] },
    ]);
  });

  it("hides devices that did not arrive", async () => {
    const [mail] = source.mail;
    const [chat] = structuredClone(source.conversations);
    if (!mail || !chat) throw new Error("fixture changed");
    delete chat.sharedId;
    await install({
      ...source,
      mail: [...source.mail, { ...mail, id: "m-0009", deviceId: "dev-0002" }],
      conversations: [{ ...chat, deviceId: "dev-0002" }],
    });
    await cases.open(CASE);
    expect((await communications.mail())?.mailboxes).toHaveLength(2);
    expect((await communications.chats())?.chats).toEqual([]);
    await openVault();
    expect((await communications.mail())?.mailboxes).toHaveLength(3);
    expect((await communications.chats())?.chats).toHaveLength(1);
  });
});

describe("conversations", () => {
  it("are new until the player opens their messages", async () => {
    await install();
    await cases.open(CASE);
    const news = async () =>
      (await communications.chats())?.chats.flatMap(({ messages }) =>
        messages.flatMap(({ id, isNew }) => (isNew ? [id] : [])),
      ) ?? [];
    const before = await news();
    expect(before.length).toBeGreaterThan(0);
    await investigation.openedMessages(CASE, before);
    expect(await news()).toEqual([]);
  });
});

describe("messages as evidence", () => {
  beforeEach(async () => {
    await install();
    await cases.open(CASE);
  });

  it("saves e-mails and chat messages once, with device and custody", async () => {
    const mail = await investigation.collectMessage(CASE, "m-0002");
    expect(mail).toMatchObject({
      value: {
        isNew: true,
        evidence: { title: "Re: Planilha de teste", source: { kind: "mail", deviceId: "dev-0001" } },
      },
    });
    expect(await investigation.collectMessage(CASE, "m-0002")).toMatchObject({
      value: { isNew: false },
    });
    const chat = await investigation.collectMessage(CASE, "m-0102");
    if (!chat.ok) throw new Error(chat.error.code);
    expect(chat.value.evidence).toMatchObject({ number: 2, source: { kind: "message" } });
    expect(await investigation.custody(chat.value.evidence.id)).toMatchObject({
      deviceName: "Notebook de teste",
      chain: [{ name: "Pessoa Dois: Encontro às 15h no portão azul." }],
      log: [{ action: "collected" }],
    });
  });

  it("refuses the investigator's own mail and items that do not exist", async () => {
    for (const id of ["m-0003", "m-9999"]) {
      expect(await investigation.collectMessage(CASE, id)).toMatchObject({
        error: { code: "NO_ORIGIN" },
      });
    }
  });

  it("fires rules that wait for a message", async () => {
    await cases.reset(CASE);
    await install({
      ...source,
      manifest: { ...source.manifest, version: "9" },
      rules: [
        {
          id: "r-0009",
          when: { type: "opened", targetId: "m-0102" },
          then: [{ type: "notify", title: "Oi", body: "" }],
        },
      ],
    });
    await cases.open(CASE);
    await investigation.openedMessages(CASE, ["m-0101", "m-0102"]);
    expect((await cases.active())?.notices).toEqual([{ title: "Oi", body: "" }]);
  });
});
