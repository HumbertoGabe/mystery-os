import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../../tools/case-builder/build.ts";
import { createCases } from "../../case-engine/cases.ts";
import { createCommunications } from "../../case-engine/communications.ts";
import { openDatabase, WORKSTATION } from "../../storage/database.ts";
import { createVfs, type Vfs } from "../vfs/vfs.ts";
import { createSearch, excerptOf, type Search } from "./search.ts";

const packed = await buildCase(source, { kdfIterations: 1 });
let count = 0;
let search: Search;
let vfs: Vfs;

beforeEach(async () => {
  count += 1;
  const db = openDatabase(`search-${String(count)}`);
  vfs = createVfs(db);
  const cases = createCases(db);
  await cases.importPackage(packed);
  await cases.open("smoke-case");
  search = createSearch(db, createCommunications(db));
});

describe("excerptOf", () => {
  it("ignores case and accents, and shows only the line", () => {
    expect(excerptOf("um\n  O Portão azul \ntrês", "portao")).toBe("O Portão azul");
    expect(excerptOf("um", "dois")).toBeNull();
    expect(excerptOf("um", "")).toBeNull();
  });

  it("cuts a long line around the text", () => {
    const excerpt = excerptOf(`${"a".repeat(500)} chave ${"b".repeat(500)}`, "CHAVE");
    expect(excerpt).toMatch(/^…a+ chave b+…$/);
    expect(excerpt?.length).toBeLessThan(150);
  });
});

describe("search", () => {
  const names = async (text: string) =>
    (await search.find(text)).files.map(({ entry }) => entry.name).sort();

  it("finds names, texts, e-mails and conversations", async () => {
    expect(await names("TABELA")).toEqual(["tabela.csv"]);
    const byContent = await search.find("arquivo de texto");
    expect(byContent.files).toMatchObject([
      { path: "/Notebook de teste/Documentos/leia-me.txt", excerpt: "Arquivo de texto de teste." },
    ]);
    expect((await search.find("7788")).mails).toMatchObject([{ mail: { id: "m-0002" } }]);
    expect((await search.find("portao azul")).chats).toMatchObject([{ message: { id: "m-0102" } }]);
  });

  it("finds the player's notes", async () => {
    const data = new TextEncoder().encode("O álibi não fecha");
    await vfs.createFile(WORKSTATION.documentsId, "nota.txt", data);
    expect(await names("alibi")).toEqual(["nota.txt"]);
  });

  it("does not give away what is hidden, disguised or not received yet", async () => {
    expect(await names("oculto")).toEqual([]);
    expect(await names("leia.txt")).toEqual([]);
    expect(await names("etiqueta")).toEqual([]);
    expect((await search.find("pen drive de teste")).mails).toEqual([]);
  });

  it("returns nothing for an empty text", async () => {
    expect(await search.find("  ")).toEqual({ files: [], mails: [], chats: [], isPartial: false });
  });
});
