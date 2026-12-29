import "fake-indexeddb/auto";
import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { createInvestigation, type Investigation } from "../services/evidence/investigation.ts";
import { createVfs } from "../services/vfs/vfs.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createCases, type Cases } from "./cases.ts";
import type { Page } from "./schemas.ts";
import { createWeb, MAX_RESULTS, normalizeAddress, searchPages, type Web } from "./web.ts";

const page = (number: number, changes: Partial<Page> = {}): Page => ({
  id: `pg-${String(number).padStart(4, "0")}`,
  address: `site.example/${String(number)}`,
  title: `Página ${String(number)}`,
  body: "Texto comum sobre pontes.",
  keywords: [],
  isIndexed: true,
  ...changes,
});

describe("normalizeAddress", () => {
  it("forgives what nobody thinks about when typing", () => {
    for (const typed of ["https://www.Site.example/A/", " site.example/a", "HTTP://site.example/a"]) {
      expect(normalizeAddress(typed)).toBe("site.example/a");
    }
  });

  it("changes nothing the second time", async () => {
    await fc.assert(
      fc.property(fc.webUrl(), (url) => {
        const once = normalizeAddress(url);
        expect(normalizeAddress(once)).toBe(once);
      }),
    );
  });
});

describe("searchPages", () => {
  it("wants every word, without accents or case, and ignores the small ones", () => {
    const pages = [
      page(1, { title: "Ponte de São João" }),
      page(2, { title: "Ponte nova", keywords: ["construtora"] }),
    ];
    const find = (text: string) => searchPages(pages, text).results.map(({ id }) => id);
    expect(find("PONTE de sao joao")).toEqual(["pg-0001"]);
    expect(find("construtora")).toEqual(["pg-0002"]);
    expect(find("ponte avião")).toEqual([]);
    expect(find("de")).toEqual([]);
    expect(find("  ")).toEqual([]);
  });

  it("finds whole words and their endings, not pieces", () => {
    const pages = [page(1, { body: "Duas pontes e um horizonte." })];
    expect(searchPages(pages, "ponte").results).toHaveLength(1);
    expect(searchPages(pages, "zonte").results).toHaveLength(0);
  });

  it("puts what is about it first, shows five at most, and hides what is not indexed", () => {
    const pages = Array.from({ length: 8 }, (_, index) => page(index + 1));
    pages.push(page(9, { title: "Pontes" }), page(10, { title: "Pontes", isIndexed: false }));
    const { results, isPartial } = searchPages(pages, "pontes");
    expect(results).toHaveLength(MAX_RESULTS);
    expect(results[0]?.id).toBe("pg-0009");
    expect(isPartial).toBe(true);
    expect(results.map(({ id }) => id)).not.toContain("pg-0010");
    expect(results[1]?.excerpt).toContain("pontes");
  });
});

const CASE = "smoke-case";
const own = structuredClone(source);
own.pages = [page(1), page(2, { isIndexed: false })];
own.rules = [
  {
    id: "r-0001",
    when: { type: "opened", targetId: "pg-0002" },
    then: [{ type: "notify", title: "Página", body: "Aberta." }],
  },
];
const packed = await buildCase(own, { kdfIterations: 1 });

describe("web", () => {
  let count = 0;
  let db: MysteryDatabase;
  let cases: Cases;
  let web: Web;
  let investigation: Investigation;

  beforeEach(async () => {
    count += 1;
    db = openDatabase(`web-${String(count)}`);
    cases = createCases(db);
    web = createWeb(db);
    investigation = createInvestigation(db, createVfs(db), { take: () => 0 });
    await cases.importPackage(packed);
    await cases.open(CASE);
  });

  it("opens a page by its address, and the case reacts", async () => {
    expect(await web.page(CASE, "https://www.site.example/2/")).toMatchObject({ id: "pg-0002" });
    expect(await web.page(CASE, "site.example/3")).toBeNull();
    await investigation.openedMessages(CASE, ["pg-0002"]);
    expect((await cases.active())?.notices.at(-1)?.title).toBe("Página");
    expect((await web.visited(CASE)).map(({ address }) => address)).toEqual(["site.example/2"]);
    expect((await cases.active())?.features).toContain("web");
  });

  it("keeps a page as evidence, only after opening it", async () => {
    expect((await investigation.collectMessage(CASE, "pg-0001")).ok).toBe(false);
    await investigation.openedMessages(CASE, ["pg-0001"]);
    const saved = await investigation.collectMessage(CASE, "pg-0001");
    if (!saved.ok) throw new Error(saved.error.code);
    expect(saved.value.evidence).toMatchObject({ title: "Página 1", source: { kind: "page" } });
    const custody = await investigation.custody(saved.value.evidence.id);
    expect(custody?.deviceName).toBe("Internet");
  });
});
