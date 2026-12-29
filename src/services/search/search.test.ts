import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../../tools/case-builder/build.ts";
import { createCases } from "../../case-engine/cases.ts";
import { createCommunications } from "../../case-engine/communications.ts";
import { openDatabase, WORKSTATION } from "../../storage/database.ts";
import { createVfs, type Vfs } from "../vfs/vfs.ts";
import { createSearch, DESK, excerptOf, type Search } from "./search.ts";

const packed = await buildCase(source, { kdfIterations: 1 });
const need = <T>(result: { ok: true; value: T } | { ok: false }): T => {
  if (!result.ok) throw new Error("failed");
  return result.value;
};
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
  it("lists every visible file, and only files", async () => {
    const paths = (await search.files()).map(({ path }) => path);
    expect(paths).toContain("/Notebook de teste/Documentos/leia-me.txt");
    expect(paths).not.toContain("/Notebook de teste/Documentos");
    expect(paths.some((path) => path.includes("oculto"))).toBe(false);
    expect(paths.some((path) => path.startsWith("/Pen drive de teste"))).toBe(false);
  });

  const names = async (text: string) =>
    (await search.find(text)).matches
      .flatMap((one) => ("entry" in one ? [one.name] : []))
      .sort();
  const ids = async (...args: Parameters<Search["find"]>) =>
    (await search.find(...args)).matches.map((one) =>
      one.kind === "mail" ? one.mail.id : one.kind === "message" ? one.message.id : one.name,
    );

  it("finds names, texts, e-mails and conversations", async () => {
    expect(await names("TABELA")).toEqual(["tabela.csv"]);
    const byContent = await search.find("arquivo de texto");
    expect(byContent.matches).toMatchObject([
      { kind: "file", placeId: "dev-0001", path: "/Notebook de teste/Documentos/leia-me.txt", excerpt: "Arquivo de texto de teste." },
    ]);
    expect(await ids("7788")).toEqual(["m-0002"]);
    expect(await ids("portao azul")).toEqual(["m-0102"]);
  });

  it("finds what is written in a PDF, also under a bar", async () => {
    expect(await search.find("segunda pagina")).toMatchObject({
      matches: [{ kind: "file", name: "relatorio.pdf", excerpt: "Segunda pagina de teste" }],
    });
    expect(await names("kx-31")).toEqual(["relatorio.pdf"]);
  });

  it("does not reveal a text with the name of a PDF, or a PDF with another name", async () => {
    const pdf = need(await vfs.read("smoke-case:f-0011"));
    await vfs.createFile(WORKSTATION.documentsId, "falso.pdf", new TextEncoder().encode("Segredo 5"));
    await vfs.createFile(WORKSTATION.documentsId, "copia.jpg", pdf);
    expect(await names("segredo 5")).toEqual([]);
    expect(await names("segunda pagina")).toEqual(["relatorio.pdf"]);
  });

  it("finds the player's notes", async () => {
    const data = new TextEncoder().encode("O álibi não fecha");
    await vfs.createFile(WORKSTATION.documentsId, "nota.txt", data);
    expect(await names("alibi")).toEqual(["nota.txt"]);
    expect(await ids("alibi", { kind: "note" })).toEqual(["nota.txt"]);
    expect(await ids("alibi", { kind: "file" })).toEqual([]);
    expect(await ids("alibi", { placeId: DESK })).toEqual(["nota.txt"]);
    expect(await ids("alibi", { placeId: "dev-0001" })).toEqual([]);
  });

  it("does not give away what is hidden, disguised or not received yet", async () => {
    expect(await names("oculto")).toEqual([]);
    expect(await names("leia.txt")).toEqual([]);
    expect(await names("etiqueta")).toEqual([]);
    expect(await ids("pen drive de teste")).toEqual([]);
  });

  it("returns nothing for an empty text", async () => {
    expect(await search.find("  ")).toEqual({ matches: [], total: 0 });
  });

  it("filters by person, and by day in the time of the device", async () => {
    const all = await ids("teste");
    const ofPerson = await ids("teste", { person: "Pessoa Dois" });
    expect(ofPerson.length).toBeGreaterThan(0);
    expect(ofPerson.length).toBeLessThan(all.length);
    // It was written at 18:30 in UTC, which is 14:30 on the device.
    const [found] = (await search.find("Planilha", { kind: "mail" }, "oldest")).matches;
    expect(found?.time).toBe("2026-03-01T18:30:00Z");
    expect(await ids("Planilha", { kind: "mail", from: "2026-03-02" })).toEqual([]);
    expect(await ids("Planilha", { kind: "mail", from: "2026-03-01", to: "2026-03-01" })).not.toEqual([]);
  });

  it("puts everything in one order, by date or name", async () => {
    const times = (await search.find("teste", {}, "oldest")).matches.map(({ time }) => time);
    expect(times).toEqual([...times].sort());
    expect((await search.find("teste")).matches.map(({ time }) => time)).toEqual([...times].reverse());
    const sorted = (await search.find("teste", {}, "name")).matches.map(({ name }) => name);
    expect(sorted).toEqual([...sorted].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true })));
  });

  it("offers only the places and people that arrived", async () => {
    const { places, people } = await search.choices();
    expect(places.map(({ id }) => id)).toEqual(["dev-0001", "inbox", DESK]);
    expect(people).toContain("Pessoa Um");
    // A name comes without its address, and an address without a name stays.
    expect(people.some((name) => name.includes("<"))).toBe(false);
    expect(people).not.toContain("um@teste.example");
  });
});
